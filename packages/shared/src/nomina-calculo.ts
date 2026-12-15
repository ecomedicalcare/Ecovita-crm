/**
 * Cálculo de la quincena (nom-3, aprobado por Carlos el 13-dic-2026: D1–D8 de docs/propuesta-nom3.md).
 * Puro: la API junta los datos y guarda el resultado. Cada línea lleva el texto que explica su número.
 * - D1: entrada o salida a mitad de quincena → salario diario (mensual ÷ 23.83) × días laborables trabajados.
 * - D2: la TSS y la DGII trabajan por mes: la 1.ª quincena retiene su mitad y la 2.ª ajusta para que el mes cuadre.
 * - D4: orden de descuentos: ley → embargo → cuotas de préstamos (la que no cabe pasa al final) → los demás del art. 201.
 */
import { isrAnual, type TramoIsr } from './nomina.js';
import { lineasAusencias, type AusenciaCalculo } from './nomina-ausencias.js';

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const pesos = (n: number) => `RD$ ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export interface ParametrosCalculo {
  afpEmpleado: number; sfsEmpleado: number; afpEmpleador: number; sfsEmpleador: number; srl: number; infotep: number; // %
  topeAfp: number; topeSfs: number; topeSrl: number; // al mes
  costoDependiente: number | null; // al mes por dependiente adicional del SFS (D7); null = sin cargar
  divisorDiario: number; // 23.83
  escala: TramoIsr[];
  minimo: number | null; // salario mínimo de la categoría vigente
  infotepBonificacion?: number; // % que retiene el INFOTEP de la bonificación del empleado (FIN-2b, Ley 116-80)
}

export interface NovedadCalculo {
  id: number; concepto_id: number; clave?: string | null; nombre: string; tipo: 'ingreso' | 'descuento';
  cotiza_tss: boolean; grava_isr: boolean; base_legal: string | null; monto: number;
}
/** `id` es el de la cuota (FIN-6): la línea del recibo apunta a ella, no solo al préstamo. */
export interface CuotaCalculo { id: number; prestamo_id: number; numero: number; monto: number; tipo: 'avance' | 'prestamo' }

/** Lo que ya se retuvo en la 1.ª quincena del mismo mes (D2). */
export interface PrimeraQuincena {
  cotizable: number; gravable: number; afp: number; sfs: number; dependientes: number; isr: number;
  afpEmpleador: number; sfsEmpleador: number; srl: number;
}

export interface EntradaRecibo {
  quincena: string; salarioMensual: number; ingreso: string; salida: string | null; dependientes: number;
  novedades: NovedadCalculo[]; cuotas: CuotaCalculo[]; primera: PrimeraQuincena | null; p: ParametrosCalculo;
  ausencias?: AusenciaCalculo[]; // nom-8v: vacaciones, permiso sin goce y licencia con subsidio
}

export type TipoLinea = 'ingreso' | 'descuento';
export interface LineaRecibo {
  clave: string; nombre: string; tipo: TipoLinea; monto: number; explica: string;
  origen?: { tipo: 'novedad' | 'cuota' | 'ausencia'; id: number; numero?: number };
}
export interface AvisoRecibo { clave: string; texto: string; bloquea: boolean }

export interface Recibo {
  lineas: LineaRecibo[]; bruto: number; cotizable: number; gravable: number; descuentos: number; neto: number;
  dias: number | null; // días laborables pagados si no fue la quincena completa
  retenido: Omit<PrimeraQuincena, 'cotizable' | 'gravable'>;
  costo: { afp: number; sfs: number; srl: number; infotep: number; total: number };
  avisos: AvisoRecibo[];
  cuotasCobradas: { prestamo_id: number; numero: number; monto: number }[];
  cuotasCorridas: { prestamo_id: number; numero: number }[];
  aplicadas: { id: number; monto: number }[]; // novedades de descuento aplicadas (en parte, si no cabían)
}

// ── Fechas de la quincena ──
const segunda = (q: string) => q.endsWith('-16');
export function finQuincena(q: string): string {
  if (!segunda(q)) return `${q.slice(0, 8)}15`;
  const [a, m] = [Number(q.slice(0, 4)), Number(q.slice(5, 7))];
  return `${q.slice(0, 8)}${String(new Date(Date.UTC(a, m, 0)).getUTCDate()).padStart(2, '0')}`;
}

/** Días laborables entre dos fechas (incluidas): lunes a viernes 1, sábado ½ (44 h; 286 al año ÷ 12 = 23.83). */
export function diasLaborables(desde: string, hasta: string): number {
  let n = 0;
  for (let d = new Date(`${desde}T12:00:00Z`); d <= new Date(`${hasta}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
    const w = d.getUTCDay();
    n += w === 0 ? 0 : w === 6 ? 0.5 : 1;
  }
  return n;
}

/** D1: salario de la quincena; si entró o salió dentro de ella, diario × días laborables trabajados (tope: la mitad). */
export function salarioQuincena(e: Pick<EntradaRecibo, 'quincena' | 'salarioMensual' | 'ingreso' | 'salida'>, divisor: number) {
  const ini = e.quincena, fin = finQuincena(e.quincena), mitad = r2(e.salarioMensual / 2);
  const desde = e.ingreso > ini ? e.ingreso : ini, hasta = e.salida && e.salida < fin ? e.salida : fin;
  if (desde > hasta) return { monto: 0, dias: 0, explica: 'No trabajó en esta quincena.' };
  if (desde === ini && hasta === fin) return { monto: mitad, dias: null, explica: `Salario mensual ${pesos(e.salarioMensual)} ÷ 2.` };
  const dias = diasLaborables(desde, hasta), diario = r2(e.salarioMensual / divisor), monto = Math.min(mitad, r2(diario * dias));
  return { monto, dias, explica: `Salario diario ${pesos(diario)} (mensual ÷ ${divisor}) × ${dias} días laborables trabajados.` };
}

/** Retención de un aporte con tope mensual (D2): la 1.ª quincena usa la mitad del tope; la 2.ª, lo del mes menos lo retenido. */
function aporte(base: number, previa: number, retenido: number, tasa: number, tope: number, enSegunda: boolean) {
  if (!enSegunda) return r2((Math.min(base, tope / 2) * tasa) / 100);
  return r2((Math.min(base + previa, tope) * tasa) / 100 - retenido);
}

export function calcularRecibo(e: EntradaRecibo): Recibo {
  const { p } = e, dos = segunda(e.quincena), pr = e.primera;
  // Cierra el mes: la 2.ª quincena, o la 1.ª si la persona sale en ella (no habrá 2.ª que ajuste; FIN-1)
  const cierra = dos || (e.salida !== null && e.salida <= finQuincena(e.quincena));
  const lineas: LineaRecibo[] = [], avisos: AvisoRecibo[] = [];
  const add = (l: LineaRecibo) => { if (l.monto !== 0) lineas.push(l); };

  // 1-2 · Ingresos
  const sal = salarioQuincena(e, p.divisorDiario);
  add({ clave: 'salario', nombre: 'Salario', tipo: 'ingreso', monto: sal.monto, explica: sal.explica });
  let cotizable = sal.monto, gravable = sal.monto;
  // nom-8v: las vacaciones son salario (cotizan y pagan ISR); lo restado (ya pagado, sin goce, SFS) baja las dos bases
  for (const l of lineasAusencias(e.ausencias ?? [], r2(e.salarioMensual / p.divisorDiario), sal.monto)) { add(l); cotizable += l.monto; gravable += l.monto; }
  for (const n of e.novedades.filter((x) => x.tipo === 'ingreso')) {
    add({ clave: `novedad`, nombre: n.nombre, tipo: 'ingreso', monto: n.monto, explica: `Novedad aprobada${n.cotiza_tss ? '; cotiza a la TSS' : ''}${n.grava_isr ? '; paga ISR' : '; exenta de ISR'}.`, origen: { tipo: 'novedad', id: n.id } });
    if (n.cotiza_tss) cotizable += n.monto;
    if (n.grava_isr) gravable += n.monto;
  }
  cotizable = r2(cotizable); gravable = r2(gravable);
  const bruto = r2(lineas.reduce((s, l) => s + l.monto, 0));

  // 3 · TSS del empleado (con el ajuste de la 2.ª quincena)
  const prev = pr ?? { cotizable: 0, gravable: 0, afp: 0, sfs: 0, dependientes: 0, isr: 0, afpEmpleador: 0, sfsEmpleador: 0, srl: 0 };
  const afp = aporte(cotizable, prev.cotizable, prev.afp, p.afpEmpleado, p.topeAfp, cierra);
  const sfs = aporte(cotizable, prev.cotizable, prev.sfs, p.sfsEmpleado, p.topeSfs, cierra);
  const ajuste = dos ? ' Ajustado al mes con lo retenido en la 1.ª quincena.' : cierra ? ' Sale en esta quincena: cierra el mes.' : ' La 2.ª quincena ajusta al mes.';
  add({ clave: 'afp', nombre: 'AFP', tipo: 'descuento', monto: afp, explica: `${p.afpEmpleado} % de lo cotizable ${pesos(cotizable)} (tope ${pesos(p.topeAfp)} al mes).${ajuste}` });
  add({ clave: 'sfs', nombre: 'SFS', tipo: 'descuento', monto: sfs, explica: `${p.sfsEmpleado} % de lo cotizable ${pesos(cotizable)} (tope ${pesos(p.topeSfs)} al mes).${ajuste}` });
  let dep = 0;
  if (e.dependientes > 0) {
    if (p.costoDependiente === null) avisos.push({ clave: 'dependiente', texto: 'Falta el costo del dependiente adicional del SFS en Parámetros: la línea sale en 0.', bloquea: false });
    else {
      // La TSS factura el mes entero: la quincena que cierra el mes cobra lo que falte (FIN-5)
      dep = cierra ? r2(p.costoDependiente * e.dependientes - prev.dependientes) : r2((p.costoDependiente * e.dependientes) / 2);
      add({ clave: 'sfs_dependientes', nombre: 'SFS dependientes adicionales', tipo: 'descuento', monto: dep,
        explica: `${e.dependientes} × ${pesos(p.costoDependiente)} al mes${cierra ? (prev.dependientes ? ` menos ${pesos(prev.dependientes)} ya retenido` : '') : ' ÷ 2'}.` });
    }
  }

  // 4 · ISR: (gravable − TSS) del mes × 12 por la escala, ÷ 12
  const tss = r2(afp + sfs);
  const isrMes = (g: number, t: number) => isrAnual(Math.max(0, r2((g - t) * 12)), p.escala) / 12;
  const isr = cierra ? r2(isrMes(gravable + prev.gravable, tss + prev.afp + prev.sfs) - prev.isr) : r2(isrMes(gravable * 2, tss * 2) / 2);
  // Si la 1.ª retuvo de más (un ingreso extra que no se repitió), la 2.ª devuelve la diferencia: el mes cuadra con el IR-3.
  add({ clave: 'isr', nombre: isr < 0 ? 'ISR (devolución del ajuste del mes)' : 'ISR', tipo: 'descuento', monto: isr, explica: cierra
    ? `Escala anual sobre (gravable del mes − TSS) × 12, ÷ 12, menos ${pesos(prev.isr)} retenido en la 1.ª quincena.${isr < 0 ? ' Se retuvo de más: se devuelve.' : ''}`
    : `Escala anual sobre (gravable ${pesos(gravable)} − TSS ${pesos(tss)}) × 24, ÷ 24.` });

  // 4b · INFOTEP del empleado: el 0,5 % de la bonificación (participación en los beneficios) es de ley (FIN-2b)
  const bonif = r2(e.novedades.filter((x) => x.tipo === 'ingreso' && x.clave === 'bonificacion').reduce((s, x) => s + x.monto, 0));
  const infotepEmp = r2((bonif * (p.infotepBonificacion ?? 0)) / 100);
  add({ clave: 'infotep_bonificacion', nombre: 'INFOTEP (bonificación)', tipo: 'descuento', monto: infotepEmp,
    explica: `${p.infotepBonificacion ?? 0} % de la bonificación ${pesos(bonif)} (Ley 116-80).` });

  // 5 · Descuentos en orden (D4): el neto nunca queda negativo
  let disponible = r2(bruto - afp - sfs - dep - isr - infotepEmp);
  if (disponible < 0) avisos.push({ clave: 'negativo', texto: 'Los descuentos de ley pasan de lo devengado: revisa el salario y las novedades.', bloquea: true });
  const aplicadas: Recibo['aplicadas'] = [], cuotasCobradas: Recibo['cuotasCobradas'] = [], cuotasCorridas: Recibo['cuotasCorridas'] = [];
  const descontar = (n: NovedadCalculo) => {
    const m = r2(Math.max(0, Math.min(n.monto, disponible)));
    if (m < n.monto) avisos.push({ clave: 'parcial', texto: `«${n.nombre}» no cabe completo: se descuentan ${pesos(m)} y el resto pasa a la próxima quincena.`, bloquea: false });
    if (m > 0) add({ clave: 'novedad', nombre: n.nombre, tipo: 'descuento', monto: m, explica: 'Novedad aprobada (art. 201).', origen: { tipo: 'novedad', id: n.id } });
    aplicadas.push({ id: n.id, monto: m });
    disponible = r2(disponible - m);
  };
  const desc = e.novedades.filter((x) => x.tipo === 'descuento');
  desc.filter((n) => n.base_legal === 'embargo_alimentario').forEach(descontar);
  for (const k of e.cuotas) {
    if (k.monto > disponible + 0.004) {
      cuotasCorridas.push({ prestamo_id: k.prestamo_id, numero: k.numero });
      avisos.push({ clave: 'cuota', texto: `La cuota ${k.numero} (${pesos(k.monto)}) no cabe en el neto: pasa al final de su tabla.`, bloquea: false });
      continue;
    }
    add({ clave: 'cuota_prestamo', nombre: k.tipo === 'avance' ? 'Avance' : `Cuota ${k.numero} del préstamo`, tipo: 'descuento', monto: k.monto,
      explica: 'Anticipo del empleador (art. 201-3).', origen: { tipo: 'cuota', id: k.id, numero: k.numero } });
    cuotasCobradas.push({ prestamo_id: k.prestamo_id, numero: k.numero, monto: k.monto });
    disponible = r2(disponible - k.monto);
  }
  desc.filter((n) => n.base_legal !== 'embargo_alimentario').forEach(descontar);

  // 6 · Costo del empleador (mismo ajuste mensual)
  const afpP = aporte(cotizable, prev.cotizable, prev.afpEmpleador, p.afpEmpleador, p.topeAfp, cierra);
  const sfsP = aporte(cotizable, prev.cotizable, prev.sfsEmpleador, p.sfsEmpleador, p.topeSfs, cierra);
  const srl = aporte(cotizable, prev.cotizable, prev.srl, p.srl, p.topeSrl, cierra);
  const infotep = r2((cotizable * p.infotep) / 100); // sobre la misma base que la TSS (propuesta §3.2.6)

  // 7 · Avisos
  if (p.minimo !== null && e.salarioMensual < p.minimo)
    avisos.push({ clave: 'minimo', texto: `El salario (${pesos(e.salarioMensual)}) está por debajo del mínimo de la categoría (${pesos(p.minimo)}).`, bloquea: true });
  if (!p.escala.length)
    avisos.push({ clave: 'parametro_falta', texto: 'No hay escala del ISR para esta fecha: cárgala en Parámetros.', bloquea: true });
  if (p.escala.some((t) => t.verificacion !== 'oficial'))
    avisos.push({ clave: 'escala', texto: 'La escala del ISR de esta fecha está «Por confirmar»: cárgala de la DGII antes de aprobar.', bloquea: true });

  const descuentos = r2(lineas.filter((l) => l.tipo === 'descuento').reduce((s, l) => s + l.monto, 0));
  return {
    lineas, bruto, cotizable, gravable, descuentos, neto: r2(bruto - descuentos), dias: sal.dias,
    retenido: { afp, sfs, dependientes: dep, isr, afpEmpleador: afpP, sfsEmpleador: sfsP, srl },
    costo: { afp: afpP, sfs: sfsP, srl, infotep, total: r2(afpP + sfsP + srl + infotep) },
    avisos, cuotasCobradas, cuotasCorridas, aplicadas,
  };
}
