import { HORAS_AVISO, tocaRespaldo } from '@ecovita/shared';
import { env } from '@/lib/env';
import { resumenError } from '@/lib/http';
import { intentos, permitir } from '@/lib/limites';
import { fechaTexto, pgConfigurado, uno } from '@/lib/pg';
import { cfgTexto } from '@/modulos/acceso/config';
import { correo } from '@/modulos/agenda/avisos/canales';
import { apartar, cerrarCortados, claveActiva, correr, listosEnteros } from './correr';

interface Resumen { listos: number; errores: number; ultimo: Date | null; fallo: boolean }
/** Lo de hoy (hora de Santo Domingo), el último listo y si el último intento terminado falló. Sin archivo entero no cuenta. */
export async function resumen(): Promise<Resumen> {
  const [enteros, f] = await Promise.all([listosEnteros(), uno<{ errores: number; fallo: boolean }>(
    `SELECT count(*) FILTER (WHERE estado = 'error' AND tipo = 'auto' AND creado_en::date = current_date)::int AS errores,
            coalesce((SELECT r.estado = 'error' FROM sistema.respaldos r WHERE r.estado <> 'en_curso' ORDER BY r.id DESC LIMIT 1), false) AS fallo
       FROM sistema.respaldos`)]);
  const dia = (d: Date) => fechaTexto(d).slice(0, 10), hoy = dia(new Date());
  return { listos: enteros.filter((r) => dia(r.creado_en) === hoy).length, errores: f?.errores ?? 0, ultimo: enteros[0]?.creado_en ?? null, fallo: !!f?.fallo };
}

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
  if (tocaRespaldo(hoy)) {
    const t = await apartar('auto', null).catch(() => null); // otro proceso ya lo tomó
    if (t) msg = (await correr(t.id, t.publica)) ? 'respaldo hecho' : 'respaldo con error';
  }
  await avisar(clave.creado_en);
  return { ok: msg !== 'respaldo con error', msg };
}

/** A quién se avisa; vacío = nadie, y la pantalla lo dice. */
export const correoAviso = async () => (env().ALERTA_ERRORES_A || await cfgTexto('smtp_admin_email', '')).trim();

/** Un correo al día como mucho (si no salió, se reintenta a la hora siguiente), sin datos de pacientes. */
async function avisar(claveDesde: Date) {
  const r = await resumen();
  if (!estaAtrasado(r, claveDesde)) return;
  const para = await correoAviso();
  if (!para) return console.warn('[respaldos] atrasado y sin correo a quién avisar');
  if (await intentos('respaldo_aviso', 86_400)) return;
  const ult = r.ultimo ? r.ultimo.toLocaleString('es-DO', { timeZone: 'America/Santo_Domingo' }) : 'ninguno todavía';
  const texto = `El respaldo automático de Ecognia no está al día.\nÚltimo respaldo completo: ${ult}.\nEntra a Base de datos › Respaldos para ver el motivo y crear uno a mano.`;
  const envio = await correo(para, 'Soporte Ecognia', '[Ecognia] El respaldo de la base no está al día', texto.split('\n').map((l) => `<p>${l}</p>`).join(''), texto);
  if (envio.ok) await permitir('respaldo_aviso', 1, 86_400);
}

/** Reloj de la API: a los 2 minutos de arrancar y luego cada hora. */
export function iniciarRespaldos() {
  const tic = () => void respaldoSiToca().catch((e: unknown) => console.warn('[respaldos]', resumenError(e)));
  setTimeout(tic, 120_000).unref?.();
  setInterval(tic, 3600_000).unref?.();
}
