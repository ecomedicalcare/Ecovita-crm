import { TIPOS_MEMORIA_IA, type CandidatoMemoriaIa, type ListaMemoriaIa, type MemoriaIaPacs, type TipoMemoriaIa } from '@ecovita/shared';
import { ej, sel, uno } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { err, exigir, id, log, puede, s, type Entrada, type Quien } from '../comun';
import { conMarca, preguntarPacs } from './llamar';
import { EXPERTO_IA, ficha, texto } from './prompts';
import { borrador, preparar, uso } from './asistente';

/**
 * ia-inf-3 · «Lo que recuerdo» (plan-informe-pacs §C2.2, decisión E7): preferencias de la clínica (las edita quien
 * configura PACS) y de cada médico (solo las suyas). «Aprender de este informe» pide a la IA hasta 4 preferencias que se
 * vean en lo escrito; nada se guarda hasta que el médico confirma cada una.
 */
const TIPOS = Object.keys(TIPOS_MEMORIA_IA) as TipoMemoriaIa[];
export const MAX_MEMORIA = 60;
const permiso = (q: Quien) => exigir(puede(q, 'puede_informar_pacs'), 'No tienes permiso para usar el asistente de IA.');
type Fila = { id: number; usuario_id: number | null; tipo: TipoMemoriaIa; texto: string; origen: 'manual' | 'aprendido'; actualizado: string };
const aMemoria = (f: Fila): MemoriaIaPacs => ({ id: f.id, ambito: f.usuario_id == null ? 'clinica' : 'medico', tipo: f.tipo, texto: f.texto, origen: f.origen, actualizado: f.actualizado });

export async function listaMemoria(q: Quien): Promise<ListaMemoriaIa> {
  permiso(q);
  const f = await sel<Fila>(`SELECT id, usuario_id, tipo, texto, origen, to_char(coalesce(actualizado_en, creado_en), 'YYYY-MM-DD') AS actualizado
    FROM pacs.ia_memoria WHERE deleted_at IS NULL AND (usuario_id = :u OR usuario_id IS NULL) ORDER BY usuario_id NULLS FIRST, id`, { u: q.uid });
  return { mias: f.filter((x) => x.usuario_id != null).map(aMemoria), clinica: f.filter((x) => x.usuario_id == null).map(aMemoria), puedeClinica: puede(q, 'puede_cfg_pacs') };
}

export async function guardarMemoria(q: Quien, i: Entrada, p: Peticion) {
  permiso(q);
  const clinica = i.ambito === 'clinica', t = s(i.texto).replace(/\s+/g, ' ').trim(), tipo = (TIPOS.includes(s(i.tipo) as TipoMemoriaIa) ? s(i.tipo) : 'otro') as TipoMemoriaIa;
  if (clinica) exigir(puede(q, 'puede_cfg_pacs'), 'Solo quien configura PACS cambia lo que recuerda la clínica.');
  if (t.length < 3) throw err('Escribe lo que la IA debe recordar.');
  if (t.length > 300) throw err('Máximo 300 caracteres por recuerdo.');
  const dueno = clinica ? null : q.uid, origen = i.origen === 'aprendido' ? 'aprendido' : 'manual';
  if (id(i.id)) {
    const n = await ej(`UPDATE pacs.ia_memoria SET tipo = :tipo, texto = :t WHERE id = :id AND deleted_at IS NULL AND usuario_id IS NOT DISTINCT FROM :d`, { id: id(i.id), tipo, t, d: dueno });
    if (!n) throw err('Ese recuerdo ya no existe.', 404, 'no_existe');
  } else {
    const c = await uno<{ n: number }>(`SELECT count(*)::int AS n FROM pacs.ia_memoria WHERE deleted_at IS NULL AND usuario_id IS NOT DISTINCT FROM :d`, { d: dueno });
    if ((c?.n ?? 0) >= MAX_MEMORIA) throw err(`Hay ${MAX_MEMORIA} recuerdos: borra alguno antes de agregar otro.`);
    await ej(`INSERT INTO pacs.ia_memoria (usuario_id, tipo, texto, origen, creado_por) VALUES (:d, :tipo, :t, :o, :u)`, { d: dueno, tipo, t, o: origen, u: q.uid });
  }
  await log(q, 'pacs_ia_memoria', `Memoria IA ${clinica ? 'de la clínica' : 'propia'}: ${id(i.id) ? 'editada' : origen === 'aprendido' ? 'aprendida' : 'agregada'}`, p);
  return { ok: true, msg: 'Guardado en «Lo que recuerdo».', memoria: await listaMemoria(q) };
}

export async function borrarMemoria(q: Quien, i: Entrada, p: Peticion) {
  permiso(q);
  const f = await uno<{ usuario_id: number | null }>(`SELECT usuario_id FROM pacs.ia_memoria WHERE id = :id AND deleted_at IS NULL`, { id: id(i.id) });
  if (!f || (f.usuario_id != null && f.usuario_id !== q.uid)) throw err('Ese recuerdo ya no existe.', 404, 'no_existe');
  if (f.usuario_id == null) exigir(puede(q, 'puede_cfg_pacs'), 'Solo quien configura PACS cambia lo que recuerda la clínica.');
  await ej(`UPDATE pacs.ia_memoria SET deleted_at = now(), deleted_by = :u WHERE id = :id`, { id: id(i.id), u: q.uid });
  await log(q, 'pacs_ia_memoria', 'Memoria IA: recuerdo borrado', p);
  return { ok: true, msg: 'Olvidado.', memoria: await listaMemoria(q) };
}

const PROMPT_APRENDER = `${EXPERTO_IA}

Ahora lees un informe que el médico ya dejó como quiere y anotas sus preferencias de redacción para los próximos
informes: estilo (breve o detallado, orden), unidades (mm o cm), frases que usa siempre y clasificaciones que aplica.
Solo preferencias generales que se vean en el texto, nunca datos de este paciente ni hallazgos de este caso. No repitas
lo que ya se recuerda. Cada una en una oración corta, en segunda persona («Usa cm para…»). Como máximo 4; si no hay
nada claro, lista vacía. Responde solo con el JSON pedido.`;
const ESQUEMA = { type: 'object', additionalProperties: false, required: ['recuerdos'], properties: { recuerdos: { type: 'array', items: {
  type: 'object', additionalProperties: false, required: ['tipo', 'texto'], properties: { tipo: { type: 'string', enum: TIPOS }, texto: { type: 'string' } } } } } };

export async function aprender(q: Quien, i: Entrada, p: Peticion): Promise<{ candidatos: CandidatoMemoriaIa[]; uso: Awaited<ReturnType<typeof uso>> }> {
  const b = borrador(i);
  if (texto(`${b.hallazgos ?? ''} ${b.conclusion ?? ''}`).length < 40) throw err('Escribe el informe antes de pedirle a la IA que aprenda de él.', 400, 'ia_vacio');
  const { c, e, quien } = await preparar(q, i.estudio_id);
  const ya = await listaMemoria(q);
  const sabidos = [...ya.clinica, ...ya.mias].map((m) => `- ${m.texto}`).join('\n') || '(nada todavía)';
  const r = await preguntarPacs(q, c, quien, { system: PROMPT_APRENDER, esquema: ESQUEMA, maxTokens: 3000,
    turnos: [{ rol: 'user', texto: `Ya se recuerda:\n${sabidos}\n\nInforme:\n${ficha(e, b)}\n\nResponde solo con JSON: {"recuerdos":[…]}` }] });
  let j: { recuerdos?: unknown } | null = null;
  try { j = JSON.parse(r.crudo.replace(/^```(json)?\s*/i, '').replace(/\s*```$/, '')) as { recuerdos?: unknown }; } catch { j = null; }
  const candidatos = (Array.isArray(j?.recuerdos) ? j.recuerdos : []).slice(0, 4).flatMap((x) => {
    const o = (x ?? {}) as Record<string, unknown>, t = s(o.texto).trim().slice(0, 300);
    // Un recuerdo con un dato tapado habla de este paciente, no de cómo escribe el médico
    return t.length >= 3 && !conMarca(t) ? [{ tipo: (TIPOS.includes(s(o.tipo) as TipoMemoriaIa) ? s(o.tipo) : 'otro') as TipoMemoriaIa, texto: t }] : [];
  });
  await log(q, 'pacs_ia_aprender', `Aprender IA [${r.c.proveedor} · ${r.c.modelo}] estudio #${e.id} — ${candidatos.length} propuestas, ${r.tokens} tokens`, p, e.id);
  return { candidatos, uso: await uso(q.uid) };
}
