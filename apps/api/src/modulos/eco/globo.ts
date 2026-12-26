import { conNombre, estadoMensaje, type AccionGlobo, type DichoGlobo, type GloboEco, type MensajeGlobo, type PanelGlobo, type PublicoGlobo, type ClaveRecorrido } from '@ecovita/shared';
import { hoyRd, type Quien } from '../agenda/comun';
import { panelDe } from '../tablero/panel';
import { ajustesGlobo, mensajesGlobo } from './globo-ajustes';
import { TEMAS, temaPorId } from './guia';
import { avisosEncendidos, resumenReciente } from './novedades';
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

async function publicosDe(q: Quien): Promise<Set<PublicoGlobo>> {
  const { propio } = await panelDe(q.uid, q.claims.rol), r = new Set<PublicoGlobo>();
  if (propio !== 'general') r.add(propio);
  // Un administrador con el panel de recepción sigue siendo administración
  if (['superadmin', 'admin'].includes(String(q.claims.rol ?? '').toLowerCase())) r.add('administracion');
  return r;
}

const veRecorrido = (q: Quien, k: string) => k === 'general' || k === 'perfil' || !!temaPorId.get(`recorrido.${k}`) && puedeTema(q, temaPorId.get(`recorrido.${k}`)!);
const accionDe = (q: Quien, m: MensajeGlobo): AccionGlobo => {
  if (m.toque === 'pregunta') return { tipo: 'pregunta', texto: m.valor };
  // Sin permiso para ese módulo, el mensaje se lee pero no ofrece un recorrido que no abriría
  if (m.toque === 'recorrido') return veRecorrido(q, m.valor) ? { tipo: 'recorrido', clave: m.valor as ClaveRecorrido } : { tipo: 'nada' };
  return { tipo: m.toque };
};

export async function globo(q: Quien): Promise<GloboEco> {
  const a = await ajustesGlobo();
  // Quien apagó los avisos de Eco tampoco ve el globito
  if (a.modo === 'apagado' || !(await avisosEncendidos(q.uid))) return { modo: 'apagado', cada: a.cada, dichos: [] };
  const [mensajes, suyos, nombre, r] = await Promise.all([mensajesGlobo(), publicosDe(q), nombreEco(), a.pendientes ? resumenReciente(q).catch(() => null) : null]);
  const hoy = hoyRd(), dichos: DichoGlobo[] = [];
  for (const m of mensajes)
    if (estadoMensaje(m, hoy) === 'sale' && (!m.publico.length || m.publico.some((x) => suyos.has(x))))
      dichos.push({ id: `clinica.${m.id}`, de: 'clinica', texto: m.texto, modulo: null, accion: accionDe(q, m) });
  for (const t of r?.tarjetas ?? [])
    if (t.aviso && !t.dinero) dichos.push({ id: `pendiente.${t.clave}`, de: 'pendiente', texto: t.frase, modulo: t.clave, accion: { tipo: 'eco' } });
  if (a.guia) {
    dichos.push({ id: 'recorrido.general', de: 'guia', texto: '¿Te enseño Ecognia en medio minuto?', modulo: null, accion: { tipo: 'recorrido', clave: 'general' } });
    for (const [tema, texto, pregunta] of INVITACIONES) {
      const t = temaPorId.get(tema);
      if (t && puedeTema(q, t)) dichos.push({ id: `guia.${tema}`, de: 'guia', texto: conNombre(texto, nombre), modulo: t.modulo, accion: { tipo: 'pregunta', texto: pregunta } });
    }
    for (const t of RECORRIDOS)
      if (puedeTema(q, t)) dichos.push({ id: t.id, de: 'guia', texto: `¿Te enseño el módulo ${t.titulo.replace('Recorrido de ', '')}? Es paso a paso y no cambia nada.`, modulo: t.modulo, accion: { tipo: 'recorrido', clave: t.modulo as ClaveRecorrido } });
  }
  return { modo: a.modo, cada: a.cada, dichos };
}

/** Lo que ve quien lo configura. */
export async function leerGlobo(uid: number): Promise<PanelGlobo> {
  const [ajustes, mensajes, misAvisos] = await Promise.all([ajustesGlobo(), mensajesGlobo(), avisosEncendidos(uid)]);
  return { ajustes, mensajes, misAvisos };
}
