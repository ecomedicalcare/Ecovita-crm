import { exigirNoAnulado } from '../clinico/anular';
import { COLS_EXTRA_EVAL, limpiarUmbrales, umbralMalo, quitarEtiquetas, seccionDeCampo, textoValor, type CambioEval, type UmbralesEval, type VersionEval } from '@ecovita/shared';
import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { cfg, cfgTexto, recargarConfig } from '../acceso/config';
import { err, exigir, log, puede, s, type Quien } from './comun';

/**
 * evaluacion-2c parte 2: historial por sección, «Completar y firmar» (la firma la marca guardar.ts), la reapertura con
 * motivo (una evaluación firmada ya no se edita: para corregirla se reabre, queda la traza y hay que volver a firmar) y
 * los umbrales del motor de hallazgos, editables por quien configura el sistema.
 */
type Fila = Record<string, unknown>;
const JSONB = new Set<string>(COLS_EXTRA_EVAL);
const IGNORAR = new Set(['estado', 'fecha_vencimiento', 'firmado_en', 'firmado_por', 'actualizado_en', 'actualizado_por', 'sv_talla_unidad', 'sv_peso_unidad', 'diseno_id']);

/** JSON con las claves ordenadas (jsonb las reordena al guardar). */
function estable(x: unknown): string {
  if (Array.isArray(x)) return `[${x.map(estable).join(',')}]`;
  if (x && typeof x === 'object') return `{${Object.keys(x as Fila).sort().map((k) => `${JSON.stringify(k)}:${estable((x as Fila)[k])}`).join(',')}}`;
  return JSON.stringify(x ?? null);
}
const comoJson = (x: unknown) => { if (typeof x !== 'string') return x ?? null; try { return JSON.parse(x); } catch { return x; } };
function igual(a: unknown, b: unknown) {
  const na = a === '' || a == null ? null : a, nb = b === '' || b == null ? null : b;
  if (na == null || nb == null) return na == null && nb == null;
  const bool = (v: unknown) => (v === true || v === 't' || v === 'true' || v === 1 ? 'true' : v === false || v === 'f' || v === 'false' || v === 0 ? 'false' : null);
  if (bool(na) && bool(nb)) return bool(na) === bool(nb);
  const [x, y] = [Number(na), Number(nb)];
  if (!Number.isNaN(x) && !Number.isNaN(y) && String(na).trim() !== '' && String(nb).trim() !== '') return x === y;
  return String(na) === String(nb);
}

/** Cambios de un guardado, agrupados por sección (los jsonb por partes: hallazgos y referidos por su sección, pruebas por prueba). */
export function cambiosPorSeccion(antes: Fila, despues: Fila): Map<string, CambioEval[]> {
  const m = new Map<string, CambioEval[]>();
  const sumar = (sec: string, c: CambioEval) => { const l = m.get(sec) ?? []; if (l.length < 40) l.push(c); m.set(sec, l); };
  for (const [col, nuevo] of Object.entries(despues)) {
    if (IGNORAR.has(col)) continue;
    if (JSONB.has(col)) {
      let a = comoJson(antes[col]), b = comoJson(nuevo);
      if (col === 'hallazgos') { // la copia automática del momento de firmar no es un cambio del médico (queda la entrada «Firmada»)
        const med = (x: unknown) => (Array.isArray(x) ? x.filter((h: Fila) => h.origen !== 'auto') : []);
        a = med(a); b = med(b);
      }
      if (col === 'hallazgos' || col === 'referidos') {
        const secs = new Set([...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])].map((h: Fila) => s(h.seccion)));
        for (const sec of secs) {
          const fa = (Array.isArray(a) ? a : []).filter((h: Fila) => s(h.seccion) === sec), fb = (Array.isArray(b) ? b : []).filter((h: Fila) => s(h.seccion) === sec);
          if (estable(fa) !== estable(fb)) sumar(sec, { campo: col, antes: textoValor(fa.map((h: Fila) => h.texto ?? h.especialidad).join('; ')), despues: textoValor(fb.map((h: Fila) => h.texto ?? h.especialidad).join('; ')) });
        }
      } else if (col === 'pruebas') {
        for (const [k, sec] of [['audio', 'audio'], ['espiro', 'espiro'], ['lab', 'estudios'], ['rx', 'estudios']] as const) {
          const pa = (a as Fila | null)?.[k], pb = (b as Fila | null)?.[k];
          if (estable(pa) !== estable(pb)) sumar(sec, { campo: `pruebas.${k}`, antes: textoValor(pa), despues: textoValor(pb) });
        }
      } else if (estable(a) !== estable(b)) sumar(seccionDeCampo(col) ?? 'otros', { campo: col, antes: textoValor(a), despues: textoValor(b) });
      continue;
    }
    const sec = seccionDeCampo(col);
    if (sec && !igual(antes[col], nuevo)) sumar(sec, { campo: col, antes: textoValor(antes[col]), despues: textoValor(nuevo) });
  }
  return m;
}

export async function registrarHistorial(c: Cliente, id: number, uid: number, cambios: Map<string, CambioEval[]>, extra?: { seccion: string; tipo: 'firma' | 'reapertura'; nota: string | null }) {
  for (const [sec, l] of cambios) await ej(`INSERT INTO clinico.evaluacion_historial (evaluacion_id, seccion, tipo, cambios, usuario_id) VALUES (:id, :sec, 'cambio', :c::jsonb, :u)`,
    { id, sec, c: JSON.stringify(l), u: uid }, c);
  if (extra) await ej(`INSERT INTO clinico.evaluacion_historial (evaluacion_id, seccion, tipo, nota, usuario_id) VALUES (:id, :sec, :t, :n, :u)`,
    { id, sec: extra.seccion, t: extra.tipo, n: extra.nota, u: uid }, c);
}

export async function historial(id: number, sec: string): Promise<VersionEval[]> {
  const f = await sel<Fila>(`SELECT h.id::int, h.seccion, to_char(h.creado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS fecha, h.tipo, h.nota, h.cambios,
      coalesce(u.nombre, u.usuario, 'Sistema') AS usuario FROM clinico.evaluacion_historial h LEFT JOIN seguridad.usuarios u ON u.id = h.usuario_id
    WHERE h.evaluacion_id = :id AND (:sec = '' OR h.seccion = :sec OR h.tipo <> 'cambio') ORDER BY h.creado_en DESC, h.id DESC LIMIT 60`, { id, sec });
  return f.map((r) => ({ id: Number(r.id), seccion: s(r.seccion), fecha: s(r.fecha), usuario: s(r.usuario), tipo: r.tipo as VersionEval['tipo'], nota: (r.nota as string) ?? null,
    cambios: Array.isArray(r.cambios) ? (r.cambios as CambioEval[]) : [] }));
}

/** Reabrir una evaluación firmada para corregirla: vuelve a borrador, se quitan los hallazgos automáticos guardados al firmar
 *  (el motor los recalcula) y queda la traza con el motivo. Hay que volver a firmarla. */
export async function reabrir(q: Quien, i: Fila, p: Peticion) {
  exigir(puede(q, 'puede_crear_evaluaciones'), 'No tienes permiso para editar evaluaciones.');
  const id = Number(i.id) || 0, motivo = quitarEtiquetas(s(i.motivo)).trim().slice(0, 500);
  if (motivo.length < 5) throw err('Escribe el motivo de la reapertura (al menos 5 caracteres).');
  await exigirNoAnulado((await uno<{ o: number | null }>('SELECT orden_id::int AS o FROM clinico.evaluaciones WHERE id = :id', { id }))?.o ?? null, 'La evaluación'); // fin-13c / H5
  const r = await tx(async (c) => {
    const e = await uno<Fila>(`SELECT id, codigo, estado, hallazgos FROM clinico.evaluaciones WHERE id = :id AND deleted_at IS NULL FOR UPDATE`, { id }, c);
    if (!e) throw err('Evaluación no encontrada.', 404, 'no_encontrado');
    if (e.estado !== 'finalizado') throw err('Solo se reabre una evaluación firmada.', 409, 'no_firmada');
    const medico = (Array.isArray(e.hallazgos) ? e.hallazgos : []).filter((h: Fila) => h.origen !== 'auto');
    await ej(`UPDATE clinico.evaluaciones SET estado = 'borrador', firmado_en = NULL, firmado_por = NULL, hallazgos = :h::jsonb, actualizado_por = :u, actualizado_en = now() WHERE id = :id`,
      { id, h: JSON.stringify(medico), u: q.uid }, c);
    await registrarHistorial(c, id, q.uid, new Map(), { seccion: 'cierre', tipo: 'reapertura', nota: motivo });
    return s(e.codigo);
  });
  await log(q, 'reabrir_evaluacion', `Evaluación ${r} reabierta para corregir. Motivo: ${motivo}`, p, id);
  return { ok: true, msg: 'Evaluación reabierta: corrígela y vuelve a firmarla.' };
}

/* ── umbrales del motor (Configuraciones › Evaluación médica) ── */
export async function umbrales(): Promise<UmbralesEval> {
  // tipo «json»: cfg() ya lo devuelve como objeto; con cfgTexto salía «[object Object]» y siempre valían los de fábrica
  const v = await cfg('eval_umbrales', {});
  try { return limpiarUmbrales(typeof v === 'string' ? JSON.parse(v) : v); } catch { return limpiarUmbrales({}); }
}
export async function guardarUmbrales(q: Quien, i: Fila, p: Peticion) {
  exigir(puede(q, 'puede_configurar_sistema'), 'Solo quien configura el sistema cambia los umbrales.');
  const malo = umbralMalo(i.umbrales);
  if (malo) throw err(malo.mensaje, 400, malo.clave);
  const u = limpiarUmbrales(i.umbrales);
  await ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en, actualizado_por) VALUES ('eval_umbrales', :v, 'json', 'evaluaciones', now(), :u)
    ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now(), actualizado_por = :u`, { v: JSON.stringify(u), u: q.uid });
  recargarConfig();
  await log(q, 'umbrales_evaluacion', 'Umbrales del motor de hallazgos de Evaluación médica actualizados', p);
  return { ok: true, msg: 'Umbrales guardados: se aplican al abrir cada evaluación.', umbrales: u };
}
