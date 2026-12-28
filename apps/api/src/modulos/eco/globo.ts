import { CLAVES_RECORRIDO, PANTALLAS_RECORRIDO, conNombre, estadoMensaje, leToca, type AccionGlobo, type AjustesRecorridos, type ClaveRecorrido, type DichoGlobo, type GloboEco, type MensajeGlobo, type PanelGlobo } from '@ecovita/shared';
import { hoyRd, type Quien } from '../agenda/comun';
import { personalDe } from './aspecto-ajustes';
import { ajustesGlobo, mensajesGlobo } from './globo-ajustes';
import { TEMAS, temaPorId } from './guia';
import { avisosEncendidos, resumenReciente } from './novedades';
import { hechosDe, publicosDe, tituloRecorrido, veRecorrido } from './recorridos';
import { ajustesRecorridos } from './recorridos-ajustes';
import { puedeTema } from './responder';
import { nombreEco } from './voz-ajustes';

/**
 * eco-10 · Lo que el globito le dice a esta persona: nunca algo que no pueda ver. [tema que da el permiso, lo que dice, la
 * pregunta que hace al tocarlo]. La prueba eco-10 comprueba que Eco entiende cada pregunta como ese tema.
 */
export const INVITACIONES: readonly (readonly [string, string, string])[] = [
  ['agenda.dato_citas', '¿Quieres saber cuántas citas hay mañana?', '¿Cuántas citas hay mañana?'],
  ['agenda.hueco', '¿Buscas un espacio libre? Te digo el primero.', '¿Cuál es el primer espacio libre?'],
  ['agenda.crear', 'Te enseño a crear una cita paso a paso.', '¿Cómo creo una cita?'],
  ['agenda.falto', '¿Un paciente no vino? Te digo cómo marcarlo.', '¿Qué hago si el paciente no vino?'],
  ['pacientes.dato_nuevos', '¿Cuántos pacientes nuevos hay este mes?', '¿Cuántos pacientes nuevos hay este mes?'],
  ['pacientes.escanear', 'Puedes registrar un paciente leyendo su cédula con la cámara.', '¿Cómo leo la cédula con la cámara?'],
  ['ventas.crear', '¿Necesitas facturar? Te digo los pasos.', '¿Cómo hago una factura?'],
  ['ventas.cerrar_caja', '¿Vas a cerrar la caja? Te guío.', '¿Cómo cierro la caja?'],
  ['ventas.por_cobrar', 'Pregúntame quién debe.', '¿Quién me debe?'],
  ['ventas.cobrado', 'Pregúntame cuánto se cobró hoy.', '¿Cuánto se cobró hoy?'],
  ['finanzas.ganancia', 'Pregúntame cuánto se ganó este mes.', '¿Cuánto se ganó este mes?'],
  ['finanzas.secuencias', '¿Te quedan comprobantes? Pregúntame.', '¿Cuántos comprobantes me quedan?'],
  ['consultorio.documentos', 'Te digo cómo dar una receta sin salir de la consulta.', '¿Cómo doy una receta en la consulta?'],
  ['historia.alergia', '¿El paciente tiene una alergia? Te digo dónde anotarla.', '¿Cómo anoto una alergia?'],
  ['pacs.pendientes', '¿Quedan estudios sin informe? Pregúntame.', '¿Qué estudios están sin informe?'],
  ['pacs.enviar', 'Te digo cómo entregarle un estudio al paciente.', '¿Cómo le envío los resultados al paciente?'],
  ['inventario.reponer', '¿Falta algo en el inventario? Pregúntame.', '¿Qué hay que reponer en el inventario?'],
  ['tareas.crear', 'Pídeme que te anote una tarea.', '¿Cómo creo una tarea?'],
  ['general.atajos', 'Con Ctrl+K llegas a cualquier parte. ¿Te digo más atajos?', '¿Qué atajos de teclado hay?'],
  ['general.eco', 'Pregúntame lo que necesites saber de Ecognia.', '¿Qué puedes hacer?'],
];
const RECORRIDOS = TEMAS.filter((t) => t.id.startsWith('recorrido.'));

const accionDe = (q: Quien, m: MensajeGlobo, rec: AjustesRecorridos): AccionGlobo => {
  if (m.toque === 'pregunta') return { tipo: 'pregunta', texto: m.valor };
  // Sin permiso para ese módulo o con el recorrido apagado, el mensaje se lee pero no ofrece un recorrido que no abriría
  if (m.toque === 'recorrido') return veRecorrido(q, m.valor) && !rec.apagados.includes(m.valor as ClaveRecorrido) ? { tipo: 'recorrido', clave: m.valor as ClaveRecorrido } : { tipo: 'nada' };
  return { tipo: m.toque };
};

export async function globo(q: Quien): Promise<GloboEco> {
  const a = await ajustesGlobo();
  // Quien apagó los avisos de Eco tampoco ve el globito; y cada quien puede ocultar solo el globito
  if (a.modo === 'apagado' || !(await avisosEncendidos(q.uid)) || (await personalDe(q.uid)).sin_globo) return { modo: 'apagado', cada: a.cada, dichos: [] };
  const [mensajes, suyos, nombre, rec, hechos, r] = await Promise.all([mensajesGlobo(), publicosDe(q.uid, q.claims.rol), nombreEco(), ajustesRecorridos(), hechosDe(q.uid), a.pendientes ? resumenReciente(q).catch(() => null) : null]);
  const hoy = hoyRd(), dichos: DichoGlobo[] = [];
  for (const m of mensajes)
    if (estadoMensaje(m, hoy) === 'sale' && (!m.publico.length || m.publico.some((x) => suyos.has(x))))
      dichos.push({ id: `clinica.${m.id}`, de: 'clinica', texto: m.texto, modulo: null, accion: accionDe(q, m, rec) });
  // eco-11 · Los obligatorios se recuerdan aunque no se sugieran los demás; el que ya terminó no se vuelve a ofrecer
  const ofrece = (k: ClaveRecorrido) => !rec.apagados.includes(k) && !hechos.has(k) && veRecorrido(q, k), obliga = (k: ClaveRecorrido) => leToca(rec.obligatorios[k], suyos);
  for (const k of CLAVES_RECORRIDO)
    if (obliga(k) && ofrece(k)) dichos.push({ id: `obligatorio.${k}`, de: 'pendiente', texto: `Te falta un recorrido: ${tituloRecorrido(k)}. ¿Lo hacemos ahora?`, modulo: k === 'general' ? null : k, accion: { tipo: 'recorrido', clave: k } });
  for (const t of r?.tarjetas ?? [])
    if (t.aviso && !t.dinero) dichos.push({ id: `pendiente.${t.clave}`, de: 'pendiente', texto: t.frase, modulo: t.clave, accion: { tipo: 'eco' } });
  if (a.guia) {
    if (rec.sugerir && ofrece('general') && !obliga('general')) dichos.push({ id: 'recorrido.general', de: 'guia', texto: '¿Te enseño Ecognia en medio minuto?', modulo: null, accion: { tipo: 'recorrido', clave: 'general' } });
    for (const [tema, texto, pregunta] of INVITACIONES) {
      const t = temaPorId.get(tema);
      if (t && puedeTema(q, t)) dichos.push({ id: `guia.${tema}`, de: 'guia', texto: conNombre(texto, nombre), modulo: t.modulo, accion: { tipo: 'pregunta', texto: pregunta } });
    }
    for (const t of rec.sugerir ? RECORRIDOS : [])
    { const k = t.id.replace('recorrido.', '') as ClaveRecorrido, p = PANTALLAS_RECORRIDO[k];
      if (ofrece(k) && !obliga(k)) dichos.push({ id: t.id, de: 'guia', texto: p ? `¿Te enseño esto? ${p.titulo}. Es paso a paso y no cambia nada.` : `¿Te enseño el módulo ${tituloRecorrido(k)}? Es paso a paso y no cambia nada.`, modulo: t.modulo, accion: { tipo: 'recorrido', clave: k } }); }
  }
  return { modo: a.modo, cada: a.cada, dichos };
}

/** Lo que ve quien lo configura. */
export async function leerGlobo(uid: number): Promise<PanelGlobo> {
  const [ajustes, mensajes, misAvisos, mio] = await Promise.all([ajustesGlobo(), mensajesGlobo(), avisosEncendidos(uid), personalDe(uid)]);
  return { ajustes, mensajes, misAvisos, oculto: mio.sin_globo };
}
