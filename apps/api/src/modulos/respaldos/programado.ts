import { DIAS_AVISO_PRUEBA, HORAS_AVISO, tocaRespaldo, type EstadoPrueba } from '@ecovita/shared';
import { resumenError } from '@/lib/http';
import { fechaTexto, pgConfigurado, uno } from '@/lib/pg';
import { avisarPorCorreo } from './aviso';
import { apartar, cerrarCortados, claveActiva, correr, listosEnteros } from './correr';
import { conexion, nubeAtrasada } from './nube/conexion';
import { copiarNube } from './nube/copiar';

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

/** La última prueba que terminó: bien (con su fecha) o la falla que hay que mirar. */
export async function estadoPrueba(): Promise<EstadoPrueba> {
  const [[bien, ultima], clave] = await Promise.all([
    Promise.all(['bien', 'mal'].map((p) => uno<{ en: Date; error: string | null }>(
      'SELECT prueba_en AS en, prueba_error AS error FROM sistema.respaldos WHERE prueba = :p ORDER BY prueba_en DESC LIMIT 1', { p }))),
    uno<{ en: Date | null }>('SELECT min(creado_en) AS en FROM sistema.respaldo_claves'),
  ]);
  const desde = bien?.en ?? clave?.en;
  const falla = ultima && (!bien || ultima.en > bien.en) ? { en: ultima.en.toISOString(), error: ultima.error ?? '' } : null;
  return { bien: bien?.en.toISOString() ?? null, falla, atrasada: !!desde && Date.now() - desde.getTime() > DIAS_AVISO_PRUEBA * 86_400_000 };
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
  await avisarPrueba();
  return { ok: msg !== 'respaldo con error', msg };
}

const hora = (d: Date | null) => (d ? d.toLocaleString('es-DO', { timeZone: 'America/Santo_Domingo' }) : 'ninguna todavía');

async function avisar(claveDesde: Date) {
  const r = await resumen();
  if (!estaAtrasado(r, claveDesde)) return;
  await avisarPorCorreo('respaldo_aviso', 'El respaldo de la base no está al día',
    `El respaldo automático de Ecognia no está al día.\nÚltima copia completa: ${hora(r.ultimo)}.\nEntra a Base de datos › Respaldos para ver el motivo y crear uno a mano.`);
}

/** res-3: la última prueba de restauración falló, o lleva demasiado sin poder hacerse. Cada noche se repite hasta que salga bien. */
export async function avisarPrueba() {
  const { falla, atrasada } = await estadoPrueba();
  if (falla) await avisarPorCorreo('respaldo_prueba_aviso', 'El respaldo no pasó la prueba de restauración',
    `La última prueba de restauración falló el ${hora(new Date(falla.en))}.\n${falla.error}\nSe repite sola con el próximo respaldo. Entra a Base de datos › Respaldos para probar ahora.`);
  else if (atrasada) await avisarPorCorreo('respaldo_prueba_aviso', 'Falta la prueba de restauración del respaldo',
    `Hace más de ${DIAS_AVISO_PRUEBA} días que no se completa una prueba de restauración.\nEntra a Base de datos › Respaldos y toca «Probar restauración».`);
}

/** res-2: la copia en OneDrive, después del respaldo del día, y el aviso si lleva más de 26 horas sin completarse. */
export async function nubeSiToca() {
  const r = await copiarNube(), c = await conexion();
  if (c && nubeAtrasada(c)) await avisarPorCorreo('respaldo_nube_aviso', 'La copia en OneDrive no está al día',
    `La copia de los respaldos en OneDrive no está al día.\nÚltima copia completa: ${hora(c.completa_en)}.\n${c.error ?? 'Todavía no ha terminado la primera copia.'}\nEntra a Base de datos › Respaldos para verlo.`);
  return r;
}

/** Lo que hace cada despertar: el respaldo del día y su copia fuera del servidor. Si uno falla, el otro igual se intenta. */
export async function respaldarYCopiar() {
  await respaldoSiToca().catch((e: unknown) => console.warn('[respaldos]', resumenError(e)));
  await nubeSiToca().catch((e: unknown) => console.warn('[respaldos nube]', resumenError(e)));
}

/** Reloj de la API: a los 2 minutos de arrancar y luego cada hora. */
export function iniciarRespaldos() {
  const tic = () => void respaldarYCopiar();
  setTimeout(tic, 120_000).unref?.();
  setInterval(tic, 3600_000).unref?.();
}
