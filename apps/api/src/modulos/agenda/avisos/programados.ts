import { resumenError } from '@/lib/http';
import { ej, sel } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { cfg, cfgBool, cfgTexto, recargarConfig } from '../../acceso/config';
import { err, exigir, log, puede, type Quien } from '../comun';
import { apartarRecordatorio, soltarRecordatorio } from './apartar';
import { correo, registrar, sms } from './canales';
import { publicadoCita } from './conPlantilla';
import { datosCita, porCorreo, porWhatsapp } from './disparos';
import { fechaCorta, horaCorta, nombreClinica } from './plantillas';

/**
 * Recordatorios PROGRAMADOS (apiAutoRecordatorios del CRM): cada disparo del esquema (Configuración › Notificaciones,
 * reminder_schedule: «24 h antes por correo», «2 h antes por WhatsApp»…) se envía una sola vez por cita y queda en
 * agenda.cita_recordatorios. Mientras el CRM PHP siga en uso, SUS tareas programadas envían: aquí todo queda listo pero
 * APAGADO con el interruptor ecognia_envios_automaticos, que se enciende el día del corte (si no, cada paciente recibiría
 * dos recordatorios).
 */
export interface Disparo { clave: string; horas_antes: number; etiqueta: string; canal: 'email' | 'whatsapp' | 'sms'; activo: boolean }
const BASE: Disparo[] = [
  { clave: 'r_24h', horas_antes: 24, etiqueta: 'Recordatorio (24h antes)', canal: 'email', activo: true },
  { clave: 'r_2h', horas_antes: 2, etiqueta: 'Recordatorio (2h antes)', canal: 'email', activo: true },
];

export async function esquema(): Promise<Disparo[]> {
  let v = await cfg('reminder_schedule', '');
  if (typeof v === 'string') { try { v = v ? JSON.parse(v) : []; } catch { v = []; } }
  const l = Array.isArray(v) ? (v as Record<string, unknown>[]) : [];
  const d = l.map((x) => ({ clave: String(x.clave ?? '').slice(0, 30), horas_antes: Number(x.horas_antes) || 0, etiqueta: String(x.etiqueta ?? '').slice(0, 100),
    canal: (['email', 'whatsapp', 'sms'].includes(String(x.canal)) ? x.canal : 'email') as Disparo['canal'], activo: !!Number(x.activo ?? 1) || x.activo === true }))
    .filter((x) => x.clave && x.horas_antes > 0);
  return d.length ? d : BASE;
}

/** Un recordatorio por su canal (quien llama ya revisó que la cita tenga correo o teléfono). */
async function mandar(d: Disparo, c: NonNullable<Awaited<ReturnType<typeof datosCita>>>): Promise<boolean> {
  if (d.canal === 'email') return (await porCorreo('recordatorio', c, d.etiqueta)).ok;
  if (d.canal === 'whatsapp') return (await porWhatsapp(c)).ok;
  // doc-5b: el SMS de la plantilla Recordatorio publicada; sin ella, el de siempre
  const m = (await publicadoCita('recordatorio', c, { etiqueta: d.etiqueta }))?.sms
    || `${d.etiqueta ? `${d.etiqueta}: ` : 'Recordatorio: '}cita para ${c.estudio} el ${fechaCorta(c.fecha)} ${horaCorta(c.fecha)}. — ${await nombreClinica()}`;
  const r = await sms(c.telefono!, m);
  await registrar(c.id, 'recordatorio', 'sms', { telefono: c.telefono!, mensaje: m, ok: r.ok, error: r.error, proveedor: r.proveedor });
  return r.ok;
}

/** Corre el esquema (lo llama la tarea programada). Apagado mientras no se encienda el interruptor. */
export async function correrRecordatorios(): Promise<{ ok: boolean; enviados: number; errores: number; msg: string }> {
  if (!(await cfgBool('ecognia_envios_automaticos', false))) return { ok: true, enviados: 0, errores: 0, msg: 'Envíos automáticos de Ecognia apagados (se encienden el día del corte).' };
  if (!(await cfgBool('send_reminder', true))) return { ok: true, enviados: 0, errores: 0, msg: 'Recordatorios automáticos desactivados en Configuración.' };
  const estados = (await cfgBool('reminder_only_confirmed', false)) ? ['confirmada'] : ['pendiente', 'confirmada'];
  const copia = await cfgBool('notify_admin_reminder_email', false);
  let enviados = 0, errores = 0;
  for (const d of (await esquema()).filter((x) => x.activo)) {
    const ids = await sel<{ id: number }>(`SELECT c.id FROM agenda.citas c WHERE c.deleted_at IS NULL AND c.estado IN (:e) AND c.fecha > now() AND c.fecha <= now() + make_interval(mins => :m)
        AND NOT EXISTS (SELECT 1 FROM agenda.cita_recordatorios r WHERE r.cita_id = c.id AND r.disparo_clave = :k AND r.deleted_at IS NULL) ORDER BY c.fecha LIMIT 50`,
    { e: estados, m: Math.round(d.horas_antes * 60), k: d.clave });
    for (const { id } of ids) {
      const c = await datosCita(Number(id));
      if (!c) continue;
      const medio = d.canal === 'email' ? c.email : c.telefono;
      if (!medio) { errores++; continue; }
      const apartado = await apartarRecordatorio(c.id, d.clave, d.canal);
      if (!apartado) continue; // otra llamada de la tarea ya lo tiene
      let ok = false;
      try { ok = await mandar(d, c); } catch (e) { console.error('[recordatorio]', resumenError(e)); }
      if (!ok) { await soltarRecordatorio(apartado); errores++; continue; }
      enviados++;
      await ej('UPDATE agenda.citas SET ultimo_recordatorio = now() WHERE id = :id', { id: c.id });
      const admin = copia ? await cfgTexto('smtp_admin_email') : '';
      if (admin) await correo(admin, 'Administración', `Recordatorio enviado · ${c.nombre}`, `<p>Se envió un recordatorio (<b>${(d.etiqueta || d.clave).replace(/[<>&]/g, '')}</b>) a ${c.nombre.replace(/[<>&]/g, '')} · ${c.estudio.replace(/[<>&]/g, '')} · ${fechaCorta(c.fecha)} ${horaCorta(c.fecha)} · ${d.canal}.</p>`, `Recordatorio enviado a ${c.nombre}`);
    }
  }
  return { ok: true, enviados, errores, msg: `Recordatorios: ${enviados} enviados, ${errores} errores.` };
}

/** Guardar el interruptor y el esquema de recordatorios (solo «Configurar el sistema»). */
export async function guardarAvisos(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(puede(q, 'puede_configurar_sistema'), 'Necesitas el permiso «Configurar el sistema».');
  const poner = (clave: string, valor: string, tipo: string) => ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en, actualizado_por)
      VALUES (:c, :v, :t, 'notificaciones', now(), :u) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now(), actualizado_por = :u`, { c: clave, v: valor, t: tipo, u: q.uid });
  const cambios: string[] = [];
  if (typeof i.automaticos === 'boolean') { await poner('ecognia_envios_automaticos', i.automaticos ? '1' : '0', 'bool'); cambios.push(`envíos automáticos ${i.automaticos ? 'ENCENDIDOS' : 'apagados'}`); }
  if (typeof i.recordatorios === 'boolean') { await poner('send_reminder', i.recordatorios ? '1' : '0', 'bool'); cambios.push(`recordatorios ${i.recordatorios ? 'activos' : 'pausados'}`); }
  if (Array.isArray(i.esquema)) {
    const l = (i.esquema as Record<string, unknown>[]).slice(0, 8).map((x, n) => ({ clave: String(x.clave || `r_${n + 1}`).replace(/[^\w-]/g, '').slice(0, 30), horas_antes: Number(x.horas_antes),
      etiqueta: String(x.etiqueta ?? '').trim().slice(0, 100), canal: ['email', 'whatsapp', 'sms'].includes(String(x.canal)) ? String(x.canal) : 'email', activo: x.activo ? 1 : 0 }));
    if (l.some((x) => !(x.horas_antes > 0 && x.horas_antes <= 720))) throw err('Cada recordatorio debe ser entre 1 hora y 30 días antes.');
    if (new Set(l.map((x) => x.clave)).size !== l.length) throw err('Hay dos recordatorios con la misma clave.');
    await poner('reminder_schedule', JSON.stringify(l), 'json'); cambios.push(`esquema de ${l.length} recordatorio${l.length === 1 ? '' : 's'}`);
  }
  recargarConfig();
  await log(q, 'config_avisos', `Avisos de la Agenda: ${cambios.join(', ') || 'sin cambios'}`, p);
  return { ok: true as const, msg: cambios.length ? `Guardado: ${cambios.join(', ')}.` : 'Sin cambios.' };
}
