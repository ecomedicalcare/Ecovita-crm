import { HORAS_AVISO, tocaRespaldo } from '@ecovita/shared';
import { env } from '@/lib/env';
import { resumenError } from '@/lib/http';
import { permitir } from '@/lib/limites';
import { pgConfigurado, uno } from '@/lib/pg';
import { cfgTexto } from '@/modulos/acceso/config';
import { correo } from '@/modulos/agenda/avisos/canales';
import { apartar, cerrarCortados, claveActiva, correr } from './correr';

interface Resumen extends Record<string, unknown> { listos: number; errores: number; ultimo: Date | null; fallo: boolean }
/** Lo de hoy (hora de Santo Domingo), el último listo y si el último intento terminado falló. */
export const resumen = () => uno<Resumen>(
  `SELECT count(*) FILTER (WHERE estado = 'listo' AND creado_en::date = current_date)::int AS listos,
          count(*) FILTER (WHERE estado = 'error' AND tipo = 'auto' AND creado_en::date = current_date)::int AS errores,
          max(creado_en) FILTER (WHERE estado = 'listo') AS ultimo,
          coalesce((SELECT r.estado = 'error' FROM sistema.respaldos r WHERE r.estado <> 'en_curso' ORDER BY r.id DESC LIMIT 1), false) AS fallo
     FROM sistema.respaldos`);

/** Atrasado = el último intento falló, o pasaron 26 h desde el último listo (o desde que existe la clave). */
export const estaAtrasado = (r: Pick<Resumen, 'ultimo' | 'fallo'>, claveDesde: Date, ahora = Date.now()) =>
  r.fallo || ahora - (r.ultimo ?? claveDesde).getTime() > HORAS_AVISO * 3600_000;

/** El respaldo del día si toca, y el aviso si algo va mal. Lo llaman el reloj de la API y el cron de la Agenda. */
export async function respaldoSiToca(): Promise<{ ok: boolean; msg: string }> {
  if (!pgConfigurado()) return { ok: true, msg: 'sin base' };
  const clave = await claveActiva();
  if (!clave) return { ok: true, msg: 'sin clave de recuperación' };
  await cerrarCortados();
  const hoy = await resumen();
  let msg = 'al día';
  if (hoy && tocaRespaldo(hoy)) {
    const t = await apartar('auto', null).catch(() => null); // otro proceso ya lo tomó
    if (t) msg = (await correr(t.id, t.publica)) ? 'respaldo hecho' : 'respaldo con error';
  }
  await avisar(clave.creado_en);
  return { ok: msg !== 'respaldo con error', msg };
}

/** Un correo al día como mucho, sin datos de pacientes. */
async function avisar(claveDesde: Date) {
  const r = await resumen();
  if (!r || !estaAtrasado(r, claveDesde)) return;
  const para = (env().ALERTA_ERRORES_A || await cfgTexto('smtp_admin_email', '')).trim();
  if (!para || !(await permitir('respaldo_aviso', 1, 86_400))) return;
  const ult = r.ultimo ? r.ultimo.toLocaleString('es-DO', { timeZone: 'America/Santo_Domingo' }) : 'ninguno todavía';
  const texto = `El respaldo automático de Ecognia no está al día.\nÚltimo respaldo completo: ${ult}.\nEntra a Base de datos › Respaldos para ver el motivo y crear uno a mano.`;
  await correo(para, 'Soporte Ecognia', '[Ecognia] El respaldo de la base no está al día', texto.split('\n').map((l) => `<p>${l}</p>`).join(''), texto);
}

/** Reloj de la API: a los 2 minutos de arrancar y luego cada hora. */
export function iniciarRespaldos() {
  const tic = () => void respaldoSiToca().catch((e: unknown) => console.warn('[respaldos]', resumenError(e)));
  setTimeout(tic, 120_000).unref?.();
  setInterval(tic, 3600_000).unref?.();
}
