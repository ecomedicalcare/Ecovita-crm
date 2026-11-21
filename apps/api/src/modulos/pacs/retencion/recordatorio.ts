import { ej, sel } from '@/lib/pg';
import { cfgBool, cfgTexto, recargarConfig } from '../../acceso/config';
import { correo } from '../../agenda/avisos/canales';
import { s } from '../comun';

/**
 * Recordatorio diario de estudios sin informe (cron-recordatorios-pacs.php): un correo-resumen al administrador
 * (smtp_admin_email) con los estudios que llevan más de pacs_recordatorio_dias sin informe firmado, urgentes primero.
 * Lo corre la tarea programada (/api/cron/agenda) una vez al día; apagado hasta el corte (ecognia_envios_automaticos) y
 * si pacs_recordatorio_activo está en 0. «Probar» lo manda ya, sin marcar el día.
 */
type F = Record<string, unknown>;
const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export async function recordatorioPacs(prueba = false): Promise<{ ok: boolean; msg: string; cantidad: number }> {
  const hoy = new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
  if (!prueba) {
    if (!(await cfgBool('ecognia_envios_automaticos', false))) return { ok: true, cantidad: 0, msg: 'Envíos automáticos de Ecognia apagados (los hace el CRM hasta el corte).' };
    if (!(await cfgBool('pacs_recordatorio_activo', false))) return { ok: true, cantidad: 0, msg: 'Recordatorio de PACS desactivado.' };
    if ((await cfgTexto('pacs_recordatorio_ultima_fecha', '')) === hoy) return { ok: true, cantidad: 0, msg: 'El recordatorio de hoy ya salió.' };
  }
  const dias = Math.max(1, Math.trunc(Number(await cfgTexto('pacs_recordatorio_dias', '3'))) || 3);
  const para = (await cfgTexto('smtp_admin_email', '')).trim();
  if (!para) return { ok: false, cantidad: 0, msg: 'Falta el correo del administrador (Configuraciones › Correo).' };
  const filas = await sel<F>(`SELECT pe.numero_estudio AS num, pe.modalidad, coalesce(pe.tipo_estudio, '') AS tipo, coalesce(pe.urgente, false) AS urg,
      trim(p.nombre || ' ' || coalesce(p.apellido, '')) AS pac, (current_date - (pe.fecha_solicitud AT TIME ZONE 'America/Santo_Domingo')::date)::int AS dias
    FROM pacs.estudios pe JOIN clinico.pacientes p ON p.id = pe.paciente_id
    WHERE pe.deleted_at IS NULL AND pe.estado NOT IN ('informado', 'entregado', 'cancelado') AND pe.fecha_solicitud <= now() - make_interval(days => :d)
      AND NOT EXISTS (SELECT 1 FROM pacs.informes pi WHERE pi.estudio_id = pe.id AND pi.deleted_at IS NULL AND pi.estado_informe = 'final')
    ORDER BY pe.urgente DESC NULLS LAST, pe.fecha_solicitud ASC LIMIT 200`, { d: dias });
  const marcar = async () => { if (!prueba) { await ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en) VALUES ('pacs_recordatorio_ultima_fecha', :v, 'string', 'pacs', now())
    ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now()`, { v: hoy }); recargarConfig(); } };
  if (!filas.length) { await marcar(); return { ok: true, cantidad: 0, msg: `Sin estudios atrasados (más de ${dias} día(s)).` }; }
  const centro = await cfgTexto('clinic_name', 'Ecomedicc'), td = 'padding:6px 10px;border-bottom:1px solid #e2e8f0';
  const html = `<div style="font-family:Arial,sans-serif;font-size:13px;color:#1e293b"><p>Hay <strong>${filas.length} estudio(s)</strong> con más de ${dias} día(s) sin informe firmado:</p>
<table style="border-collapse:collapse;width:100%"><tr style="background:#f1f5f9"><th style="${td};text-align:left">N.° de estudio</th><th style="${td};text-align:left">Paciente</th><th style="${td};text-align:left">Estudio</th><th style="${td};text-align:left">Esperando</th></tr>
${filas.map((f) => `<tr><td style="${td}">${esc(s(f.num))}${f.urg ? ' <b style="color:#b91c1c">URGENTE</b>' : ''}</td><td style="${td}">${esc(s(f.pac))}</td><td style="${td}">${esc(s(f.modalidad))} — ${esc(s(f.tipo))}</td><td style="${td}">${Number(f.dias)} día(s)</td></tr>`).join('')}
</table><p style="margin-top:14px;font-size:12px;color:#64748b">Recordatorio automático diario de ${esc(centro)}.</p></div>`;
  const texto = filas.map((f) => `• ${s(f.num)}${f.urg ? ' (URGENTE)' : ''} — ${s(f.pac)} — ${s(f.modalidad)} ${s(f.tipo)} — ${Number(f.dias)} día(s)`).join('\n');
  const r = await correo(para, 'Administración', `⏰ ${filas.length} estudio(s) PACS sin informe — ${centro}`, html, texto);
  if (r.ok) await marcar();
  return { ok: r.ok, cantidad: filas.length, msg: r.ok ? `Recordatorio enviado a ${para} (${filas.length} estudio(s)).` : `No se pudo enviar: ${r.error ?? 'error'}` };
}
