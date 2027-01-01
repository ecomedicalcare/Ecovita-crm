import { BIBLIOTECA_IA, anonimizarIa, buscarBiblioteca, type FuenteIaPacs, type TextosInforme } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import { exigir, puede, type Quien } from '../comun';
import { listaMemoria } from './memoria';
import { texto, type Ficha } from './prompts';

/**
 * ia-inf-3 (plan-informe-pacs §C2): lo que acompaña cada pedido al asistente, después de las instrucciones fijas (que
 * quedan en caché): la memoria de la clínica y del médico («Lo que recuerdo») y las fuentes de la biblioteca que se
 * parecen al estudio (guías curadas, la plantilla del mismo tipo y frases propias), numeradas [F1], [F2]… para citarlas.
 */
export interface ContextoIa { texto: string; fuentes: FuenteIaPacs[] }
const corto = (h: string | null | undefined, n = 900) => texto(h ?? '').slice(0, n);

export async function contextoIa(q: Quien, e: Ficha, b: Partial<TextosInforme>, pedido = ''): Promise<ContextoIa> {
  const mem = await listaMemoria(q);
  const lineas: string[] = [];
  // Caben 40: si hay más, al médico le quedan al menos 25, y entre las suyas mandan las más nuevas
  const mias = mem.mias.slice(-Math.max(25, 40 - mem.clinica.length));
  const pref = [...mem.clinica.slice(0, 40 - mias.length).map((m) => `- (clínica) ${m.texto}`), ...mias.map((m) => `- (médico) ${m.texto}`)];
  if (pref.length) lineas.push('Preferencias de la clínica y del médico (respétalas salvo que choquen con las reglas de seguridad; las del médico mandan sobre las de la clínica):', ...pref, '');
  const consulta = `${e.tipo} ${e.region} ${e.indicacion} ${pedido} ${texto(b.hallazgos)} ${texto(b.conclusion)}`;
  const docs: { titulo: string; fuente: string; cuerpo: string }[] = buscarBiblioteca(consulta, e.modalidad).map((g) => ({ titulo: g.titulo, fuente: g.fuente, cuerpo: g.texto }));
  const [pl] = e.tipo ? await sel<{ nombre: string; h: string; c: string }>(`SELECT coalesce(nombre, tipo_estudio) AS nombre, hallazgos_base AS h, conclusion_base AS c FROM pacs.plantillas_informe
    WHERE deleted_at IS NULL AND activa IS NOT FALSE AND modalidad = :m AND lower(tipo_estudio) = lower(:t) ORDER BY orden NULLS LAST, id LIMIT 1`, { m: e.modalidad, t: e.tipo }) : [];
  if (pl && (corto(pl.h) || corto(pl.c))) docs.push({ titulo: `Plantilla «${pl.nombre}»`, fuente: 'Plantilla de la clínica', cuerpo: `Hallazgos: ${corto(pl.h)} Impresión: ${corto(pl.c, 400)}` });
  const palabras = consulta.toLowerCase().match(/[a-záéíóúñ]{5,}/g) ?? [];
  if (palabras.length) {
    const fr = await sel<{ titulo: string; html: string }>(`SELECT titulo, html FROM pacs.frases WHERE deleted_at IS NULL AND activa AND (modalidad IS NULL OR modalidad = :m)
      AND lower(titulo) ~ :re ORDER BY orden, id LIMIT 2`, { m: e.modalidad, re: [...new Set(palabras)].slice(0, 20).join('|') });
    for (const f of fr) docs.push({ titulo: `Frase «${f.titulo}»`, fuente: 'Frase de la clínica', cuerpo: corto(f.html, 400) });
  }
  // ia-inf-4 (E8): hasta 2 informes firmados del mismo tipo, de otros pacientes y sin datos que los identifiquen
  if (e.tipo) {
    const cs = await sel<{ h: string; c: string; nombre: string; apellido: string; cedula: string; pasaporte: string }>(`SELECT pi.hallazgos AS h, pi.conclusion AS c,
        p.nombre, coalesce(p.apellido, '') AS apellido, coalesce(p.cedula, '') AS cedula, coalesce(p.pasaporte, '') AS pasaporte
      FROM pacs.informes pi JOIN pacs.estudios pe ON pe.id = pi.estudio_id JOIN clinico.pacientes p ON p.id = pe.paciente_id
      WHERE pi.deleted_at IS NULL AND pi.estado_informe = 'final' AND pe.deleted_at IS NULL AND pe.id <> :id
        AND pe.paciente_id <> (SELECT paciente_id FROM pacs.estudios WHERE id = :id) AND pe.modalidad = :m AND lower(pe.tipo_estudio) = lower(:t)
      ORDER BY pi.firmado_en DESC NULLS LAST LIMIT 2`, { id: e.id, m: e.modalidad, t: e.tipo });
    for (const x of cs) {
      const anon = (h: string, n: number) => anonimizarIa(corto(h, n), [x.nombre, x.apellido], [x.cedula, x.pasaporte]);
      if (corto(x.h)) docs.push({ titulo: 'Caso parecido firmado', fuente: 'Informe firmado de la clínica (anónimo)', cuerpo: `Ejemplo de estilo; no copies sus hallazgos ni sus medidas. Hallazgos: ${anon(x.h, 700)} Impresión: ${anon(x.c, 300)}` });
    }
  }
  const fuentes = docs.map((d, i) => ({ ref: `F${i + 1}`, titulo: d.titulo, fuente: d.fuente }));
  if (docs.length) lineas.push('Biblioteca (úsala si aplica; cita la que uses por su referencia):', ...docs.map((d, i) => `[F${i + 1}] ${d.titulo} — ${d.fuente}: ${d.cuerpo}`), '');
  return { texto: lineas.join('\n'), fuentes };
}

/** Solo las guías curadas (sin datos de la clínica), para la medición contra el banco. */
export function textoGuias(consulta: string, modalidad: string): string {
  const g = buscarBiblioteca(consulta, modalidad);
  return g.length ? ['Biblioteca (úsala si aplica; cita la que uses por su referencia):', ...g.map((x, i) => `[F${i + 1}] ${x.titulo} — ${x.fuente}: ${x.texto}`), ''].join('\n') : '';
}

/** En el chat, [F1] pasa a «(Fuente)» para que el médico vea de dónde sale sin buscar la referencia. */
export const citar = (html: string, f: FuenteIaPacs[]) => html.replace(/\[F(\d+)\]/g, (m, n: string) => { const x = f[Number(n) - 1]; return x ? `(${x.fuente})` : ''; });

/** Para la pestaña «Biblioteca»: las guías curadas y cuántas plantillas y frases propias se consultan. */
export async function listaBiblioteca(q: Quien): Promise<{ guias: typeof BIBLIOTECA_IA; plantillas: number; frases: number }> {
  exigir(puede(q, 'puede_informar_pacs'), 'No tienes permiso para usar el asistente de IA.');
  const [n] = await sel<{ p: number; f: number }>(`SELECT (SELECT count(*)::int FROM pacs.plantillas_informe WHERE deleted_at IS NULL AND activa IS NOT FALSE) AS p,
    (SELECT count(*)::int FROM pacs.frases WHERE deleted_at IS NULL AND activa) AS f`);
  return { guias: BIBLIOTECA_IA, plantillas: n?.p ?? 0, frases: n?.f ?? 0 };
}
