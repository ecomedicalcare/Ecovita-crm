import { MINUTOS_CRITICO } from '@ecovita/shared';
import { ej, sel } from '@/lib/pg';
import { cfgBool, cfgTexto } from '../../acceso/config';
import { correo } from '../../agenda/avisos/canales';
import { registrarLog } from '../../perfil/registro';
import { s } from '../comun';
import { nombreCentro } from './critico';

/**
 * pacs-m2 · F1: escalado de los hallazgos críticos sin acuse. Los que pasan de MINUTOS_CRITICO (60) sin aviso
 * registrado van en un correo al administrador (smtp_admin_email), una sola vez cada uno (escalado_en). Lo corre la
 * tarea programada (/api/cron/agenda, cada 30 min) y respeta el interruptor de envíos automáticos de Ecognia; la
 * campana los marca vencidos aunque el correo no salga.
 */
type F = Record<string, unknown>;
const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export async function escalarCriticos(): Promise<{ ok: boolean; msg: string; cantidad: number }> {
  if (!(await cfgBool('ecognia_envios_automaticos', false))) return { ok: true, cantidad: 0, msg: 'Envíos automáticos de Ecognia apagados (se encienden el día del corte).' };
  const filas = await sel<F>(`SELECT pc.id::int, pe.numero_estudio AS num, pc.hallazgo, floor(extract(epoch FROM now() - pc.marcado_en) / 60)::int AS min
    FROM pacs.criticos pc JOIN pacs.estudios pe ON pe.id = pc.estudio_id
    WHERE pc.avisado_en IS NULL AND pc.escalado_en IS NULL AND pc.deleted_at IS NULL AND pc.marcado_en < now() - make_interval(mins => :m)
    ORDER BY pc.marcado_en LIMIT 100`, { m: MINUTOS_CRITICO });
  if (!filas.length) return { ok: true, cantidad: 0, msg: 'Sin hallazgos críticos por escalar.' };
  const para = (await cfgTexto('smtp_admin_email', '')).trim();
  if (!para) return { ok: false, cantidad: 0, msg: 'Falta el correo del administrador (Configuraciones › Correo).' };
  const centro = await nombreCentro();
  // Sin nombres de pacientes: el número de estudio basta para abrirlo en Ecognia.
  const lineas = filas.map((f) => `Estudio ${s(f.num)} — ${s(f.hallazgo)} — firmado hace ${Number(f.min)} min`);
  const html = `<div style="font-family:Arial,sans-serif;font-size:14px"><p><strong>${filas.length} hallazgo(s) crítico(s)</strong> llevan más de ${MINUTOS_CRITICO} minutos sin aviso registrado al médico:</p>
    <ul>${lineas.map((l) => `<li>${esc(l)}</li>`).join('')}</ul><p>Ábralos en PACS de Ecognia, avise al médico y registre el aviso.</p></div>`;
  const r = await correo(para, 'Administración', `Hallazgo crítico sin avisar — ${centro}`, html, `${lineas.join('\n')}\n\nÁbralos en PACS de Ecognia y registre el aviso.`);
  if (!r.ok) return { ok: false, cantidad: 0, msg: `No se pudo enviar el escalado: ${r.error}` };
  await ej('UPDATE pacs.criticos SET escalado_en = now() WHERE id = ANY(:ids)', { ids: filas.map((f) => Number(f.id)) });
  // A la bitácora (actor 0 = la tarea programada), sin nombres de pacientes
  await registrarLog(0, 'pacs_critico_escalado', 'pacs', `Escalado al administrador: ${filas.map((f) => `estudio ${s(f.num)}`).join(', ')}`, { ip: 'cron', ua: 'tarea programada' });
  return { ok: true, cantidad: filas.length, msg: `Escalado al administrador: ${filas.length} hallazgo(s) crítico(s).` };
}
