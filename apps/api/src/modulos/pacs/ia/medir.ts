import { BANCO_IA, SECCIONES_INFORME, calificarIa, camposDeIa, type CasoBancoIa, type MedicionIaPacs, type ResultadoCasoIa, type TextosInforme } from '@ecovita/shared';
import { ej, sel, uno } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { esSuper } from '../../configuracion/comun';
import { configIa, type ConfigIa } from '../../evaluaciones/ia';
import { err, exigir, log, s, type Quien } from '../comun';
import { htmlSeguro } from '../informe/html';
import { conTope } from '../../ia/uso';
import { techoDe } from './llamar';
import { preguntar } from './proveedor';
import { aHtml, pedidoSugerir, type Ficha } from './prompts';
import { textoGuias } from './biblioteca';

/**
 * ia-inf-4 · Medición contra el banco (plan-informe-pacs §C4): pasa los 30 casos ficticios por el proveedor y el modelo
 * guardados, con las mismas instrucciones y guías que un pedido real (sin memoria ni casos de la clínica, para que la
 * medición sea comparable), y califica cada respuesta con calificarIa. Corre en segundo plano, de a 3 casos, y guarda el
 * avance en pacs.ia_mediciones; la pantalla consulta el estado. Solo el superadministrador; no cuenta en el tope diario.
 */
const A_LA_VEZ = 3, VENCE_MIN = 30;

function leerJson(t: string): Record<string, unknown> | null {
  const limpio = t.replace(/^```(json)?\s*/i, '').replace(/\s*```$/, '');
  try { return JSON.parse(limpio) as Record<string, unknown>; } catch { const m = limpio.match(/\{[\s\S]+\}/); try { return m ? (JSON.parse(m[0]) as Record<string, unknown>) : null; } catch { return null; } }
}

async function unCaso(uid: number, c: ConfigIa, caso: CasoBancoIa): Promise<{ r: ResultadoCasoIa; tokens: number }> {
  const base = { id: caso.id, tipo: caso.tipo, clase: caso.clase };
  const f: Ficha = { id: 0, tipo: caso.tipo, modalidad: caso.modalidad, region: '', indicacion: caso.indicacion ?? '', sexo: '', edad: null, lado: caso.lado ?? '' };
  try {
    const modo = caso.clase === 'patologica' ? 'hallazgo' : 'redactar';
    const x = pedidoSugerir(f, {}, modo, caso.pedido, textoGuias(`${caso.tipo} ${caso.pedido}`, caso.modalidad));
    // Gasta del tope de PACS; sin respaldo, que mide la IA elegida
    const { r } = await conTope({ uid, modulo: 'pacs', c, sirve: [], techo: techoDe(x), hacer: (k) => preguntar(k, x) });
    const j = leerJson(r.texto);
    if (!j) return { r: { ...base, ok: false, fallas: [{ regla: 'formato', detalle: 'La respuesta no fue un JSON válido' }] }, tokens: r.tokens };
    const textos = Object.fromEntries(SECCIONES_INFORME.map((x) => [x.k, camposDeIa(htmlSeguro(aHtml(s(j[x.k]))), `b-${x.k}-`)])) as TextosInforme;
    const fallas = calificarIa(caso, textos);
    return { r: { ...base, ok: !fallas.length, fallas }, tokens: r.tokens };
  } catch (e) { return { r: { ...base, ok: false, fallas: [], error: e instanceof Error ? e.message.slice(0, 200) : String(e) }, tokens: 0 }; }
}

async function correr(uid: number, id: number, c: ConfigIa) {
  const cola = [...BANCO_IA];
  const trabajador = async () => {
    for (let caso = cola.shift(); caso; caso = cola.shift()) {
      const { r, tokens } = await unCaso(uid, c, caso);
      await ej(`UPDATE pacs.ia_mediciones SET hechos = hechos + 1, aprobados = aprobados + :a, tokens = tokens + :t, resultados = resultados || :r::jsonb WHERE id = :id`,
        { id, a: r.ok ? 1 : 0, t: tokens, r: JSON.stringify([r]) });
    }
  };
  try {
    await Promise.all(Array.from({ length: A_LA_VEZ }, trabajador));
    await ej(`UPDATE pacs.ia_mediciones SET estado = 'lista', terminado_en = now() WHERE id = :id`, { id });
  } catch { await ej(`UPDATE pacs.ia_mediciones SET estado = 'error', terminado_en = now() WHERE id = :id`, { id }); }
}

type Fila = Omit<MedicionIaPacs, 'resultados'> & { resultados: ResultadoCasoIa[] | string };
export async function mediciones(q: Quien): Promise<MedicionIaPacs[]> {
  exigir(esSuper(q), 'Solo el superadministrador mide el asistente.');
  // una corrida que quedó a medias (el servidor se reinició) se da por interrumpida
  await ej(`UPDATE pacs.ia_mediciones SET estado = 'error', terminado_en = now() WHERE estado = 'corriendo' AND creado_en < now() - make_interval(mins => :m)`, { m: VENCE_MIN });
  const f = await sel<Fila>(`SELECT id::int, proveedor, modelo, estado, total, hechos, aprobados, tokens, resultados,
      to_char(creado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS creado,
      to_char(terminado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS terminado
    FROM pacs.ia_mediciones ORDER BY id DESC LIMIT 6`);
  return f.map((x) => ({ ...x, resultados: typeof x.resultados === 'string' ? (JSON.parse(x.resultados) as ResultadoCasoIa[]) : x.resultados }));
}

export async function medir(q: Quien, p: Peticion) {
  exigir(esSuper(q), 'Solo el superadministrador mide el asistente.');
  const c = await configIa();
  if (!c.clave) throw err('Guarda primero la clave del proveedor.', 409, 'ia_sin_clave');
  const ya = await uno<{ id: number }>(`SELECT id::int FROM pacs.ia_mediciones WHERE estado = 'corriendo' AND creado_en >= now() - make_interval(mins => :m)`, { m: VENCE_MIN });
  if (ya) throw err('Ya hay una medición corriendo: espera a que termine.', 409, 'ia_midiendo');
  const r = await uno<{ id: number }>(`INSERT INTO pacs.ia_mediciones (proveedor, modelo, total, creado_por) VALUES (:p, :m, :t, :u) RETURNING id::int`,
    { p: c.proveedor, m: c.modelo, t: BANCO_IA.length, u: q.uid });
  await log(q, 'pacs_ia_medir', `Medición del asistente con el banco (${BANCO_IA.length} casos) [${c.proveedor} · ${c.modelo}]`, p, r!.id);
  void correr(q.uid, r!.id, c); // en segundo plano: la pantalla consulta el avance
  return { ok: true, id: r!.id, msg: `Midiendo ${BANCO_IA.length} casos con ${c.modelo}…` };
}
