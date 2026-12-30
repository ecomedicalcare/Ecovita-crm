import { ej, sel, uno } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { cfg, cfgBool, cfgTexto } from '../../acceso/config';
import { err, exigir, log, puede, type Quien } from '../comun';
import { correo, registrar, sms, whatsapp, type Resultado } from './canales';
import { CLAVE_SMS, publicadoCita } from './conPlantilla';
import { PIE_CONFIRMAR } from '../../conversaciones/siNo';
import { correoIngles, PIE_CONFIRMAR_EN, smsIngles, whatsappIngles } from './ingles';
import { plantillaCorreo, plantillaSms, varsWhatsapp, type CitaAviso, type TipoCorreo, type TipoSms } from './plantillas';

/**
 * Cuándo se avisa al paciente: al crear (confirmación por correo / WhatsApp / SMS), al cancelar, al
 * marcar «no se presentó» (correo cortés) y al completar (agradecimiento), más el recordatorio y el SMS manuales.
 * Estos dependen de una acción hecha en Ecognia, así que el CRM no los repite. Los recordatorios PROGRAMADOS están en
 * programados.ts y quedan apagados hasta el corte (interruptor ecognia_envios_automaticos).
 */
export async function datosCita(id: number): Promise<(CitaAviso & { medico: string; estado: string }) | null> {
  const c = await uno<Record<string, unknown>>(`SELECT c.id, coalesce(nullif(trim(c.nombre), ''), trim(coalesce(c.paciente_nombre, '') || ' ' || coalesce(c.paciente_apellido, ''))) AS nombre,
      c.email, c.telefono, c.estado, c.idioma, to_char(c.fecha, 'YYYY-MM-DD HH24:MI:SS') AS fecha, coalesce(m.nombre || ' ' || coalesce(m.apellido, ''), '') AS medico,
      coalesce((SELECT string_agg(e.estudio, ', ' ORDER BY e.orden, e.id) FROM agenda.cita_estudios e WHERE e.cita_id = c.id AND e.deleted_at IS NULL), c.estudio, '') AS estudio
    FROM agenda.citas c LEFT JOIN clinico.medicos m ON m.id = c.medico_id WHERE c.id = :id AND c.deleted_at IS NULL`, { id });
  if (!c) return null;
  return { id, nombre: String(c.nombre ?? ''), email: (c.email as string) || null, telefono: (c.telefono as string) || null, estudio: String(c.estudio ?? ''),
    fecha: String(c.fecha), medico: String(c.medico ?? '').trim(), estado: String(c.estado), idioma: c.idioma === 'en' ? 'en' : 'es' };
}

export async function porCorreo(tipo: TipoCorreo, c: CitaAviso, etiqueta = ''): Promise<Resultado> {
  if (!c.email) return { ok: false, error: 'La cita no tiene correo' };
  // doc-5b: la plantilla publicada en Plantillas › Correos; sin ella, el texto de Notificaciones
  const p = c.idioma === 'en' ? await correoIngles(tipo, c, etiqueta) : ((await publicadoCita(tipo, c, { etiqueta })) ?? (await plantillaCorreo(tipo, c, etiqueta)));
  const r = await correo(c.email, c.nombre, p.asunto, p.html, p.texto);
  await registrar(c.id, tipo, 'email', { mensaje: p.asunto, ok: r.ok, error: r.error });
  return r;
}
export async function porSms(tipo: TipoSms, c: CitaAviso, registroTipo: string = tipo): Promise<Resultado> {
  if (!c.telefono) return { ok: false, error: 'La cita no tiene teléfono' };
  const m = c.idioma === 'en' ? await smsIngles(tipo, c) : (await publicadoCita(CLAVE_SMS[tipo], c))?.sms || (await plantillaSms(tipo, c));
  const r = await sms(c.telefono, m);
  await registrar(c.id, registroTipo, 'sms', { telefono: c.telefono, mensaje: m, ok: r.ok, error: r.error, proveedor: r.proveedor });
  return r;
}
export async function porWhatsapp(c: CitaAviso & { medico?: string }, tipo: 'confirmacion' | 'recordatorio' = 'recordatorio'): Promise<Resultado> {
  if (!c.telefono) return { ok: false, error: 'La cita no tiene teléfono' };
  // Tanda L (29-dic-2026): si la cita espera confirmación, el paciente puede contestar SÍ o NO (conversaciones/confirmar.ts)
  const pide = tipo === 'recordatorio' && (c as { estado?: string }).estado === 'pendiente' && (await cfgBool('whatsapp_confirmar_respuesta', true));
  if (c.idioma === 'en') return whatsapp(c.id, c.telefono, varsWhatsapp(c, c.medico), tipo, undefined, await whatsappIngles(c, tipo), pide ? PIE_CONFIRMAR_EN : '');
  return whatsapp(c.id, c.telefono, varsWhatsapp(c, c.medico), tipo, undefined, (await publicadoCita(tipo, c))?.whatsapp || undefined, pide ? PIE_CONFIRMAR : '');
}

/** Al crear la cita: confirmación por correo y/o WhatsApp (si se marcaron) y SMS si está activo en Configuración. */
export async function avisarCreacion(id: number, o: { email: boolean; whatsapp: boolean }): Promise<{ hechos: string[]; fallos: string[] }> {
  const c = await datosCita(id);
  const hechos: string[] = [], fallos: string[] = [];
  if (!c) return { hechos, fallos };
  const anotar = (r: Resultado, que: string) => (r.ok ? hechos.push(que) : fallos.push(`${que.split(' ')[0]} (${r.error ?? 'error'})`));
  try {
    if (o.email && c.email) anotar(await porCorreo('confirmacion', c), `correo a ${c.email}`);
    if (o.whatsapp && c.telefono) anotar(await porWhatsapp(c, 'confirmacion'), 'WhatsApp');
    if (c.telefono && (await cfgBool('send_sms', false)) && (await cfgBool('send_confirmation', true))) anotar(await porSms('confirmada', c, 'confirmacion'), 'SMS');
  } catch (e) { console.error('[avisos] creación', (e as Error).message); }
  return { hechos, fallos };
}

/** Al cambiar el estado: agradecimiento (completada), cancelación, o el correo cortés de «no se presentó». */
export async function avisarEstado(id: number, estado: string, antes: string, noShow = true): Promise<{ noshow: 'enviado' | 'sin_email' | 'error' | 'apagado' | null }> {
  if (estado === antes) return { noshow: null };
  const c = await datosCita(id);
  if (!c) return { noshow: null };
  try {
    const conSms = c.telefono && (await cfgBool('send_sms', false));
    if (estado === 'completada' && (await cfgBool('send_thank_you', false))) {
      if (c.email) await porCorreo('agradecimiento', c);
      if (conSms) await porSms('completada', c, 'agradecimiento');
    }
    if (estado === 'cancelada' && (await cfgBool('send_cancellation', true))) {
      if (c.email) await porCorreo('cancelacion', c);
      if (conSms) await porSms('cancelada', c, 'cancelacion');
    }
    if (estado === 'no_show') {
      if (!noShow || !(await cfgBool('send_noshow', true))) return { noshow: 'apagado' };
      if (!c.email) return { noshow: 'sin_email' };
      return { noshow: (await porCorreo('no_show', c)).ok ? 'enviado' : 'error' };
    }
  } catch (e) { console.error('[avisos] estado', (e as Error).message); }
  return { noshow: null };
}

/** «Enviar recordatorio» de la cita: correo, WhatsApp o ambos. */
export async function recordatorioManual(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(puede(q, 'puede_enviar_recordatorios'), 'No tienes permiso para enviar recordatorios.');
  const canal = ['email', 'whatsapp', 'ambos'].includes(String(i.canal)) ? String(i.canal) : 'email';
  const c = await datosCita(Number(i.id) || 0);
  if (!c) throw err('Cita no encontrada.', 404, 'no_encontrado');
  if (c.estado === 'cancelada') throw err('No se puede recordar una cita cancelada.');
  const hechos: string[] = [], fallos: string[] = [];
  if (canal !== 'whatsapp') { if (!c.email) fallos.push('la cita no tiene correo'); else { const r = await porCorreo('recordatorio', c); (r.ok ? hechos : fallos).push(r.ok ? `correo a ${c.email}` : r.error!); } }
  if (canal !== 'email') { if (!c.telefono) fallos.push('la cita no tiene teléfono'); else { const r = await porWhatsapp(c); (r.ok ? hechos : fallos).push(r.ok ? `WhatsApp a ${c.telefono}` : r.error!); } }
  if (!hechos.length) throw err(`No se pudo enviar el recordatorio: ${fallos.join('; ')}.`, 502, 'envio');
  await ej('UPDATE agenda.citas SET ultimo_recordatorio = now() WHERE id = :id', { id: c.id });
  await log(q, 'recordatorio_manual', `Recordatorio de la cita #${c.id} por ${canal}`, p, c.id);
  return { ok: true as const, msg: `Recordatorio enviado: ${hechos.join(' y ')}.${fallos.length ? ` No se pudo: ${fallos.join('; ')}.` : ''}` };
}

/** SMS manual (confirmada / cancelada / completada), sin importar el estado real (para reenviar o corregir). */
export async function smsManual(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(puede(q, 'puede_enviar_recordatorios'), 'No tienes permiso para enviar notificaciones.');
  const tipo = String(i.tipo) as TipoSms;
  if (!['confirmada', 'cancelada', 'completada'].includes(tipo)) throw err('Datos inválidos.');
  const c = await datosCita(Number(i.id) || 0);
  if (!c) throw err('Cita no encontrada.', 404, 'no_encontrado');
  if (!c.telefono) throw err('La cita no tiene teléfono.');
  const r = await porSms(tipo, c);
  if (!r.ok) throw err(`No se pudo enviar el SMS: ${r.error}.`, 502, 'envio');
  await log(q, 'sms_manual', `SMS «${tipo}» de la cita #${c.id}`, p, c.id);
  return { ok: true as const, msg: `SMS enviado a ${c.telefono}.` };
}

/** Estado de los canales (sin mostrar ninguna clave) y si los envíos programados están encendidos. */
export async function estadoAvisos() {
  const hay = async (...k: string[]) => (await Promise.all(k.map((x) => cfgTexto(x)))).every(Boolean);
  const ultimos = await sel<Record<string, unknown>>(`SELECT canal, estado, count(*)::int AS n FROM sistema.notificaciones_log WHERE fecha_envio > now() - interval '30 days' GROUP BY canal, estado`);
  return {
    correo: await hay('smtp_host', 'smtp_username'), sms: await hay('twilio_account_sid', 'twilio_auth_token', 'twilio_from_number'), whatsapp: await hay('whatsapp_api_token', 'whatsapp_phone_number_id'),
    automaticos: await cfgBool('ecognia_envios_automaticos', false), recordatorios: await cfgBool('send_reminder', true), esquema: (await cfg('reminder_schedule', [])) as unknown,
    mes: ultimos.map((u) => ({ canal: String(u.canal), estado: String(u.estado ?? 'enviado'), n: Number(u.n) })),
  };
}
