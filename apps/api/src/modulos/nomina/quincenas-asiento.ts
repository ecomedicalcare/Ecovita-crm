import { asientoQuincena, finQuincena, nombrePeriodo, type CuentaNomina, type Recibo, type TipoPeriodo } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { uno, type Cliente } from '@/lib/pg';
import { cfgNum } from '../acceso/config';
import { nuevoAsiento, periodoDe, revertirAsiento, siguienteNumero } from '../agenda/contab';

/**
 * Asiento de la quincena (nom-4, D1 de docs/propuesta-nom4.md, Carlos 14-dic-2026): nace al aprobar, con la fecha del
 * cierre de la quincena, y se cancela (o se revierte si su período ya cerró) al reabrir. Las cuentas salen de la
 * configuración (`nom_cuenta_<rol>_id`, que llena el catálogo base); si falta una, no se aprueba: nada a medias.
 */
const NOMBRE: Record<CuentaNomina, string> = {
  sueldos: 'Sueldos y salarios', aportes: 'TSS — aporte patronal', infotep_gasto: 'INFOTEP (gasto)', tss: 'TSS por pagar',
  isr: 'Retenciones de empleados (IR-3)', infotep: 'INFOTEP por pagar', cxc_empleados: 'Cuentas por cobrar a empleados',
  otros: 'Descuentos de empleados por pagar', por_pagar: 'Sueldos por pagar', regalia: 'Regalía pascual', bonificacion: 'Bonificaciones',
  prestaciones: 'Prestaciones laborales',
};

/** El diario y la cuenta de cada rol. Lanza un error claro con lo que falta. */
export async function cuentasNomina(c: Cliente, roles: readonly CuentaNomina[]) {
  const did = await cfgNum('nom_diario_id', 0, 0, 1e12);
  const diario = did ? await uno<{ id: number; codigo: string }>(`SELECT id::int AS id, codigo FROM contabilidad.diarios WHERE id = :did AND deleted_at IS NULL`, { did }, c) : null;
  const ids = new Map<CuentaNomina, number>();
  for (const r of roles) ids.set(r, await cfgNum(`nom_cuenta_${r}_id`, 0, 0, 1e12));
  const faltan = roles.filter((r) => !ids.get(r)).map((r) => `«${NOMBRE[r]}»`);
  if (!diario) faltan.unshift('el diario de la nómina');
  if (faltan.length)
    throw new HttpError(400, `Falta en Contabilidad › Catálogo base: ${faltan.join(', ')}. Cárgalo y vuelve a aprobar.`, 'contabilidad');
  return { diario: diario!, cuenta: (r: CuentaNomina) => ids.get(r)! };
}

/** Crea el asiento de lo que se debe por la quincena (o la corrida especial, nom-7 D7). Devuelve su id. */
export async function asentarQuincena(c: Cliente, run: { id: number; tipo: TipoPeriodo; quincena: string; anio: number | null; etiqueta?: string | null }, recibos: readonly Recibo[], uid: number): Promise<number> {
  const quincena = run.quincena;
  const lineas = asientoQuincena(recibos, run.tipo === 'quincena' ? 'sueldos' : run.tipo);
  const { diario, cuenta } = await cuentasNomina(c, [...new Set(lineas.map((l) => l.cuenta))]);
  const fecha = finQuincena(quincena), per = await periodoDe(fecha, c);
  if (per.cerrado) throw new HttpError(400, `El período ${per.nombre} está cerrado: ábrelo para registrar la nómina.`, 'fecha');
  const total = Math.round(lineas.reduce((s, l) => s + l.debe, 0) * 100) / 100;
  const nombre = nombrePeriodo(run.tipo, quincena, run.anio, run.etiqueta);
  const desc = run.tipo === 'quincena' ? `Nómina de la ${nombre}` : `Nómina: ${nombre}`;
  const ref = run.tipo === 'quincena' ? `nomina:${quincena}` : run.tipo === 'liquidacion' ? `nomina:liquidacion:${run.id}` : `nomina:${run.tipo}:${run.anio}`;
  return nuevoAsiento(c, { numero: await siguienteNumero(diario.codigo, c), diario: diario.id, fecha, periodo: per.id, ref, desc, monto: total, uid },
    lineas.map((l) => ({ cuenta: cuenta(l.cuenta), debe: l.debe, haber: l.haber, desc: l.desc })));
}

/** Al reabrir: cancela el asiento (o lo revierte con fecha de hoy si su período cerró). */
export async function desasentarQuincena(c: Cliente, asientoId: number | null, motivo: string, uid: number) {
  if (asientoId) await revertirAsiento(c, asientoId, `Reabrir nómina: ${motivo}`, uid);
}
