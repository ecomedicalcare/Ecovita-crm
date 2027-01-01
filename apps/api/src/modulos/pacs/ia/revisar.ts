import { SECCIONES_INFORME, TIPOS_OBS_IA, type ObservacionIaPacs, type RevisionIaPacs, type SeccionInforme, type TipoObsIa } from '@ecovita/shared';
import type { Peticion } from '../../acceso/registro';
import { err, log, s, type Entrada, type Quien } from '../comun';
import { preguntarPacs } from './llamar';
import { EXPERTO_IA, ficha, texto } from './prompts';
import { borrador, preparar, uso } from './asistente';
import { contextoIa } from './biblioteca';

/**
 * ia-inf-2 · «Revisar» (plan-informe-pacs §C1): la IA lee el informe escrito y devuelve observaciones (lado, medidas que
 * no cuadran entre hallazgos e impresión, seguimiento que falta, contradicciones y ortografía). Cada una trae, si se
 * puede, el texto exacto a cambiar y su reemplazo; el médico decide cuál aplica. No reescribe el informe.
 */
const PROMPT_REVISAR = `${EXPERTO_IA}

Ahora revisas un informe que escribió el médico, como un colega antes de firmar. Busca solo problemas reales:
- lado: el texto nombra un lado distinto al del estudio, o hallazgos e impresión no coinciden en el lado;
- medida: una medida de la impresión no coincide con la de hallazgos, una unidad imposible o un valor fuera de lo razonable;
- seguimiento: la impresión pide seguimiento o estudio (por su clasificación o gravedad) y las recomendaciones no lo dicen;
- contradiccion: hallazgos e impresión se contradicen (p. ej. «normal» en uno y patología en el otro);
- ortografia: faltas de ortografía o de acentos;
- otro: cualquier otro error que un especialista corregiría.
Para cada problema: "seccion" (tecnica, hallazgos, conclusion o recomendaciones), "texto" (qué pasa, en una oración),
"buscar" (el fragmento EXACTO, copiado letra por letra del informe, de pocas palabras) y "reemplazar" (cómo debe quedar).
Si el arreglo no es un cambio de texto puntual, deja "buscar" y "reemplazar" vacíos. Nunca inventes números en "reemplazar":
si falta una medida, dilo en "texto". Como máximo 8 observaciones, primero las más graves. Si no hay problemas, lista vacía.
Responde solo con el JSON pedido.`;

const TIPOS = Object.keys(TIPOS_OBS_IA) as TipoObsIa[];
const SECS = SECCIONES_INFORME.map((x) => x.k);
const ESQUEMA = { type: 'object', additionalProperties: false, required: ['observaciones'], properties: { observaciones: { type: 'array', items: {
  type: 'object', additionalProperties: false, required: ['tipo', 'seccion', 'texto', 'buscar', 'reemplazar'],
  properties: { tipo: { type: 'string', enum: TIPOS }, seccion: { type: 'string', enum: SECS }, texto: { type: 'string' }, buscar: { type: 'string' }, reemplazar: { type: 'string' } } } } } };

/** Valida lo que volvió del proveedor: tipos y secciones conocidos, y «buscar» que de verdad esté en esa sección. */
export function limpiarObservaciones(crudo: unknown, b: Partial<Record<SeccionInforme, string>>): ObservacionIaPacs[] {
  const lista = Array.isArray((crudo as { observaciones?: unknown })?.observaciones) ? (crudo as { observaciones: unknown[] }).observaciones : [];
  return lista.slice(0, 8).flatMap((o) => {
    const x = (o ?? {}) as Record<string, unknown>, sec = s(x.seccion) as SeccionInforme, tipo = s(x.tipo) as TipoObsIa;
    const t = s(x.texto).trim().slice(0, 400);
    if (!t || !SECS.includes(sec)) return [];
    let buscar = s(x.buscar).trim().slice(0, 300), reemplazar = s(x.reemplazar).trim().slice(0, 300);
    if (!buscar || !texto(b[sec]).includes(buscar) || buscar === reemplazar) { buscar = ''; reemplazar = ''; }
    return [{ tipo: TIPOS.includes(tipo) ? tipo : 'otro', seccion: sec, texto: t, buscar, reemplazar }];
  });
}

export async function revisar(q: Quien, i: Entrada, p: Peticion): Promise<RevisionIaPacs> {
  const b = borrador(i);
  if (!texto(b.hallazgos) && !texto(b.conclusion)) throw err('Escribe los hallazgos o la impresión antes de pedir la revisión.', 400, 'ia_vacio');
  const { c, e, quien } = await preparar(q, i.estudio_id);
  const ctx = await contextoIa(q, e, b);
  const r = await preguntarPacs(q, c, quien, { system: PROMPT_REVISAR, esquema: ESQUEMA, turnos: [{ rol: 'user', texto: `${ctx.texto}\nRevisa este informe.\n\n${ficha(e, b)}\n\nResponde solo con JSON: {"observaciones":[…]}` }] });
  let j: unknown = null;
  const limpio = r.texto.replace(/^```(json)?\s*/i, '').replace(/\s*```$/, '');
  try { j = JSON.parse(limpio); } catch { const m = limpio.match(/\{[\s\S]+\}/); try { j = m ? JSON.parse(m[0]) : null; } catch { j = null; } }
  if (!j) throw err('La IA no devolvió un formato válido. Intenta de nuevo.', 502, 'ia_formato');
  const observaciones = limpiarObservaciones(j, b);
  await log(q, 'pacs_ia_revisar', `Revisión IA [${r.c.proveedor} · ${r.c.modelo}] estudio #${e.id} — ${observaciones.length} observaciones, ${r.tokens} tokens`, p, e.id);
  return { observaciones, uso: await uso(q.uid), proveedor: r.c.proveedor };
}
