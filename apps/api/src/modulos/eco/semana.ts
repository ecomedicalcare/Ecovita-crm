import type { NovedadEco } from '@ecovita/shared';
import { uno } from '@/lib/pg';
import { hoyRd, puede, sumarDias, type Quien } from '../agenda/comun';
import { movimientos } from '../agenda/dinero';
import { totales } from '../reportes/comercial';
import { enCache } from '../tablero/cache';
import { dinero } from '../tesoreria/comun';

/**
 * eco-5 · La semana pasada (de lunes a domingo) contra la anterior. Lo facturado es la cuenta de Reportes › Comercial y lo
 * cobrado, la del recibo de cierre: Eco no tiene cuentas propias. El permiso lo revisa quien la llama.
 */
/** El lunes de la semana de un día. */
export const lunesDe = (f: string) => sumarDias(f, -((new Date(`${f}T00:00:00Z`).getUTCDay() + 6) % 7));
const pesos = (v: number) => `${v < 0 ? '−' : ''}${dinero(Math.abs(v)).replace(' ', '\u00a0')}`;
const corta = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}`;
const cambio = (a: number, b: number) => {
  if (b <= 0) return '';
  const p = Math.round(((a - b) / b) * 100);
  return p ? `, ${Math.abs(p)} % ${p > 0 ? 'más' : 'menos'} que la semana anterior` : ', igual que la semana anterior';
};

interface Cuenta { facturado: number; antes: number; cobrado: number; atendidas: number; nuevos: number }
const cuentas = (d: string, h: string) => enCache(`eco:semana:${d}`, 600_000, async (): Promise<Cuenta> => {
  const [a, b, m, c] = await Promise.all([totales(d, h), totales(sumarDias(d, -7), sumarDias(h, -7)), movimientos(d, h),
    uno<{ atendidas: number; nuevos: number }>(`SELECT (SELECT count(*)::int FROM agenda.citas WHERE deleted_at IS NULL AND estado = 'completada' AND fecha >= :d::date AND fecha < :h::date + 1) AS atendidas,
      (SELECT count(*)::int FROM clinico.pacientes WHERE deleted_at IS NULL AND (creado_en AT TIME ZONE 'America/Santo_Domingo')::date BETWEEN :d::date AND :h::date) AS nuevos`, { d, h })]);
  return { facturado: a.total, antes: b.total, cobrado: m.reduce((s, x) => s + x.monto, 0), atendidas: Number(c?.atendidas ?? 0), nuevos: Number(c?.nuevos ?? 0) };
});

/** null = no hubo movimiento: no se avisa de una semana vacía. */
export async function resumenSemana(q: Quien): Promise<Pick<NovedadEco, 'titulo' | 'frase' | 'filas'> | null> {
  const d = sumarDias(lunesDe(hoyRd()), -7), h = sumarDias(d, 6), c = await cuentas(d, h);
  const citas = puede(q, 'puede_ver_citas') && puede(q, 'puede_eco_agenda'), nuevos = puede(q, 'puede_ver_pacientes');
  if (!c.facturado && !Math.round(c.cobrado) && !(citas && c.atendidas)) return null;
  return {
    titulo: `Tu semana del ${corta(d)} al ${corta(h)}`,
    frase: c.facturado ? `Se facturaron ${pesos(c.facturado)}${cambio(c.facturado, c.antes)}.` : 'No hubo facturas emitidas.',
    filas: [{ txt: 'Cobrado', valor: pesos(c.cobrado) }, ...(citas ? [{ txt: 'Citas atendidas', valor: c.atendidas.toLocaleString('en-US') }] : []),
      ...(nuevos ? [{ txt: 'Pacientes nuevos', valor: c.nuevos.toLocaleString('en-US') }] : [])],
  };
}

/** Lo mismo, preguntado en el chat. */
export async function semana(q: Quien): Promise<string> {
  const r = await resumenSemana(q);
  return r ? `${r.titulo.replace('Tu semana', 'La semana')}: ${r.frase.charAt(0).toLowerCase()}${r.frase.slice(1)}\n${r.filas.map((f) => `${f.txt}: **${f.valor}**`).join(' · ')}.` : 'La semana pasada no hubo movimiento.';
}
