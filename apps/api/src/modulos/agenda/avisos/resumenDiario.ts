import { sel } from '@/lib/pg';
import { cfgBool, cfgTexto } from '../../acceso/config';
import type { Peticion } from '../../acceso/registro';
import { ahoraRd, exigir, hoyRd, log, puede, type Quien } from '../comun';
import { apartarDia, soltarDia } from './apartar';
import { correo, sms, whatsapp } from './canales';
import { horaCorta } from './plantillas';

/**
 * Resumen diario al administrador (apiResumenDiarioAdmin de api-agenda.php): las citas CONFIRMADAS de hoy, por hora,
 * por correo (smtp_admin_email), WhatsApp y/o SMS (al número de la clínica), con las plantillas admin_digest_*.
 * Una sola vez al día (admin_digest_last_sent), a partir de la hora admin_digest_hora; la prueba manual no cuenta.
 */
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export async function resumenDiario(prueba = false): Promise<{ ok: boolean; cantidad: number; enviados: string[]; errores: string[]; msg: string }> {
  const hoy = hoyRd();
  const nada = (msg: string) => ({ ok: true, cantidad: 0, enviados: [], errores: [], msg });
  if (!prueba) {
    if (!(await cfgBool('ecognia_envios_automaticos', false))) return nada('Envíos automáticos de Ecognia apagados (se encienden el día del corte).');
    if (!(await cfgBool('admin_digest_enabled', false))) return nada('Resumen diario desactivado en Configuración › Notificaciones.');
    if ((await cfgTexto('admin_digest_last_sent', '')) === hoy) return nada(`El resumen de hoy (${hoy}) ya se había enviado.`);
    const hora = (await cfgTexto('admin_digest_hora', '07:00')).slice(0, 5);
    if (/^\d{2}:\d{2}$/.test(hora) && ahoraRd().slice(11, 16) < hora) return nada(`El resumen sale a las ${hora}.`);
  }
  const citas = await sel<{ nombre: string; fecha: string; estudios: string | null; estudio: string | null }>(`SELECT c.nombre, to_char(c.fecha, 'YYYY-MM-DD HH24:MI:SS') AS fecha, c.estudio,
      (SELECT string_agg(ce.estudio, ', ' ORDER BY ce.orden, ce.id) FROM agenda.cita_estudios ce WHERE ce.cita_id = c.id AND ce.deleted_at IS NULL) AS estudios
    FROM agenda.citas c WHERE c.deleted_at IS NULL AND c.estado = 'confirmada' AND c.fecha >= :f::date AND c.fecha < :f::date + 1 ORDER BY c.fecha`, { f: hoy });
  const filas = citas.map((c) => ({ hora: horaCorta(c.fecha), nombre: String(c.nombre ?? ''), estudio: c.estudios || c.estudio || 'consulta' }));
  const cantidad = filas.length;
  const vacio = 'No tienes citas confirmadas para hoy.';
  const listaTexto = cantidad ? filas.map((f) => `• ${f.hora} — ${f.nombre} (${f.estudio})`).join('\n') : vacio;
  const listaHtml = cantidad ? `<ul style="padding-left:18px;margin:8px 0;">${filas.map((f) => `<li><b>${f.hora}</b> — ${esc(f.nombre)} (${esc(f.estudio)})</li>`).join('')}</ul>` : `<p>${vacio}</p>`;
  const vars = (t: string) => t.replaceAll('{fecha}', `${hoy.slice(8, 10)}/${hoy.slice(5, 7)}/${hoy.slice(0, 4)}`).replaceAll('{cantidad}', String(cantidad));
  const ok: string[] = [], mal: string[] = [];
  // Se aparta el día antes de enviar: dos llamadas a la vez no mandan dos resúmenes
  if (!prueba && !(await apartarDia('admin_digest_last_sent', hoy, 'notificaciones'))) return nada(`El resumen de hoy (${hoy}) ya se había enviado.`);

  if (await cfgBool('admin_digest_email', true)) {
    const para = (await cfgTexto('smtp_admin_email', '')).trim();
    const plantilla = vars(await cfgTexto('admin_digest_email_template', 'Buen día,\n\nHoy {fecha} tienes {cantidad} cita(s) confirmada(s):\n\n{lista}\n\nEcognia'));
    const html = `<div style="font-family:Arial,sans-serif;">${esc(plantilla).replace(/\n/g, '<br>').replace('{lista}', listaHtml)}</div>`;
    const r = para ? await correo(para, 'Administración', vars(await cfgTexto('admin_digest_email_subject', '📋 Resumen del día — {cantidad} citas confirmadas')), html, plantilla.replace('{lista}', listaTexto))
      : { ok: false, error: 'falta el correo del administrador' };
    (r.ok ? ok : mal).push(r.ok ? 'email' : `email (${r.error ?? 'error'})`);
  }
  const texto = vars(await cfgTexto('admin_digest_texto_template', '📋 Hoy {fecha}: {cantidad} cita(s) confirmada(s)\n\n{lista}')).replace('{lista}', listaTexto);
  const numero = (await cfgTexto('clinic_whatsapp', '')).trim();
  for (const canal of ['whatsapp', 'sms'] as const) {
    if (!(await cfgBool(`admin_digest_${canal}`, false))) continue;
    if (!numero) { mal.push(`${canal} (falta el número en Configuración › Clínica)`); continue; }
    const r = canal === 'sms' ? await sms(numero, texto) : await whatsapp(null, numero, {}, 'resumen_diario', texto);
    (r.ok ? ok : mal).push(r.ok ? canal : `${canal} (${r.error ?? 'error'})`);
  }
  const msg = `${cantidad} cita(s) — enviado por: ${ok.length ? ok.join(', ') : 'ninguno'}${mal.length ? ` · falló: ${mal.join(', ')}` : ''}`;
  if (!prueba) {
    // Si no salió por ningún canal, se suelta el día para que la próxima vuelta del cron lo intente de nuevo (antes quedaba
    // marcado como enviado y no se reintentaba hasta mañana). El resultado se guarda para verlo en la tarjeta del resumen.
    const reintenta = !ok.length && mal.length > 0;
    if (reintenta) await soltarDia('admin_digest_last_sent', hoy);
    await apartarDia('admin_digest_ultimo', `${ahoraRd().slice(0, 16)} · ${msg}${reintenta ? ' · se reintenta en la próxima vuelta' : ''}`, 'notificaciones');
  }
  return { ok: !mal.length || !!ok.length, cantidad, enviados: ok, errores: mal, msg };
}

/** «Enviar de prueba ahora» (Configurar el sistema): no marca el día como enviado. */
export async function resumenDiarioPrueba(q: Quien, p: Peticion) {
  exigir(puede(q, 'puede_configurar_sistema'), 'Necesitas el permiso «Configurar el sistema».');
  const r = await resumenDiario(true);
  await log(q, 'resumen_diario_admin', `Resumen diario de prueba: ${r.msg}`, p);
  return { ...r, msg: `Prueba: ${r.msg}` };
}
