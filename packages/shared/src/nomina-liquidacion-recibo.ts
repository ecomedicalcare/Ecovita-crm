/**
 * El recibo de la liquidación (nom-8, docs/propuesta-nom-salidas.md, Carlos 15-dic-2026). Puro.
 * - Lo que es salario (lo pendiente y las vacaciones) pasa por el motor de la quincena: cotiza a la TSS, paga ISR y
 *   cierra el mes con lo ya retenido.
 * - Regalía, preaviso, cesantía y lo pactado van exentos (CT art. 222; Código Tributario art. 299 ◐).
 * - D4: los préstamos se cobran solo de los derechos adquiridos; el preaviso y la cesantía se pagan completos.
 */
import { calcularRecibo, type AvisoRecibo, type CuotaCalculo, type EntradaRecibo, type LineaRecibo, type Recibo } from './nomina-calculo.js';
import {
  diasCesantia, diasPreaviso, prestacionesDe, type Antiguedad, type CausaSalida, type ParamsLiquidacion, type Promedio, type RenglonLiquidacion,
} from './nomina-liquidacion.js';
import { pesosRD } from './nomina-regalia.js';

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Un ingreso que es salario (cotiza y paga ISR) y no sale de una novedad: vacaciones o una quincena pendiente. */
export interface ExtraSalario { clave: string; nombre: string; monto: number; explica: string; dias: number | null; base: number | null; articulo: string }

export interface EntradaLiquidacion {
  causa: CausaSalida; preavisoDado: boolean; pactado: number | null; notaPactado: string;
  antiguedad: Antiguedad; promedio: Promedio; p: ParamsLiquidacion;
  quincena: EntradaRecibo; // la quincena de la salida: su salario (0 si ya se pagó), sus novedades y lo retenido en el mes
  extras: ExtraSalario[];
  regalia: { monto: number; explica: string } | null;
  cuotas: (CuotaCalculo & { quincena: string })[]; // todas las pendientes de sus préstamos activos, de la más vieja a la más nueva
}
export interface Liquidacion { recibo: Recibo; renglones: RenglonLiquidacion[]; referencia: { preaviso: number; cesantia: number } | null; pendientes: string[] }

export function calcularLiquidacion(e: EntradaLiquidacion): Liquidacion {
  // 1 · Salario: el motor de la quincena, con los extras como ingresos que cotizan y pagan ISR (id negativo = extra)
  const extras = e.extras.filter((x) => x.monto > 0);
  const base = calcularRecibo({
    ...e.quincena, cuotas: [],
    novedades: [...e.quincena.novedades, ...extras.map((x, i) => ({ id: -(i + 1), concepto_id: 0, clave: x.clave, nombre: x.nombre, tipo: 'ingreso' as const,
      cotiza_tss: true, grava_isr: true, base_legal: null, monto: x.monto }))],
  });
  const lineas: LineaRecibo[] = base.lineas.map((l) => {
    if (l.origen?.tipo !== 'novedad' || l.origen.id >= 0) return l;
    const x = extras[-l.origen.id - 1]!;
    return { clave: x.clave, nombre: x.nombre, tipo: 'ingreso', monto: l.monto, explica: x.explica };
  });
  const renglones: RenglonLiquidacion[] = [];
  const sal = lineas.find((l) => l.clave === 'salario');
  if (sal) renglones.push({ clave: 'salario', nombre: 'Salario pendiente', dias: base.dias, base: null, monto: sal.monto, articulo: '', explica: sal.explica, exento: false });
  for (const x of extras) renglones.push({ clave: x.clave, nombre: x.nombre, dias: x.dias, base: x.base, monto: x.monto, articulo: x.articulo, explica: x.explica, exento: false });
  for (const l of lineas.filter((y) => y.tipo === 'ingreso' && y.origen?.tipo === 'novedad'))
    renglones.push({ clave: 'novedad', nombre: l.nombre, dias: null, base: null, monto: l.monto, articulo: '', explica: l.explica, exento: false });

  // 2 · Exentos: regalía, preaviso, cesantía y lo pactado
  const exentos: LineaRecibo[] = [];
  const exento = (clave: string, nombre: string, monto: number, explica: string, articulo: string, dias: number | null) => {
    if (monto <= 0) return;
    exentos.push({ clave, nombre, tipo: 'ingreso', monto, explica: `${explica} Exento de ISR y TSS.` });
    renglones.push({ clave, nombre, dias, base: dias === null ? null : e.promedio.diario, monto, articulo, explica, exento: true });
  };
  if (e.regalia) exento('regalia', 'Regalía proporcional', e.regalia.monto, e.regalia.explica.replace(/ Sin descuentos ni impuestos \(CT arts\. 219 y 222\)\.$/, ''), 'CT arts. 219, 220 y 222', null);
  const dPre = diasPreaviso(e.antiguedad.meses, e.p), ces = diasCesantia(e.antiguedad, e.p);
  const monPre = r2(dPre * e.promedio.diario), monCes = r2(ces.dias * e.promedio.diario);
  const toca = prestacionesDe(e.causa, e.preavisoDado);
  if (toca.preaviso) exento('preaviso', 'Preaviso', monPre, `${dPre} días × ${pesosRD(e.promedio.diario)} (salario diario promedio), con ${e.antiguedad.texto}.`, 'CT art. 76', dPre);
  if (toca.cesantia) exento('cesantia', 'Cesantía', monCes, `(${ces.explica.replace(/\.$/, '')}) × ${pesosRD(e.promedio.diario)} (salario diario promedio).`, 'CT art. 80', ces.dias);
  if (e.causa === 'mutuo' && e.pactado) exento('pactado', 'Monto pactado', e.pactado, `Mutuo acuerdo: ${e.notaPactado}`, 'CT art. 69', null);

  // 3 · D4: préstamos, solo de los derechos adquiridos (lo neto del salario + la regalía)
  const avisos: AvisoRecibo[] = [...base.avisos];
  let disponible = r2(Math.max(0, base.neto) + (e.regalia?.monto ?? 0));
  const cobradas: Recibo['cuotasCobradas'] = [], porPrestamo = new Map<number, { monto: number; id: number; numero: number }>();
  let falta = 0;
  for (const k of e.cuotas) {
    const m = r2(Math.min(k.monto, disponible));
    if (m > 0) {
      cobradas.push({ prestamo_id: k.prestamo_id, numero: k.numero, monto: m });
      const x = porPrestamo.get(k.prestamo_id) ?? { monto: 0, id: k.id, numero: k.numero };
      porPrestamo.set(k.prestamo_id, { ...x, monto: r2(x.monto + m) });
      disponible = r2(disponible - m);
    }
    falta = r2(falta + k.monto - m);
  }
  const prestamos: LineaRecibo[] = [...porPrestamo].map(([pr, x]) => ({ clave: 'cuota_prestamo', nombre: `Saldo del préstamo n.º ${pr}`, tipo: 'descuento', monto: x.monto,
    explica: 'Se cobra de los derechos adquiridos; el preaviso y la cesantía se pagan completos (D4, art. 201-3).', origen: { tipo: 'cuota', id: x.id, numero: x.numero } }));
  for (const l of prestamos) renglones.push({ clave: l.clave, nombre: l.nombre, dias: null, base: null, monto: -l.monto, articulo: 'CT art. 201', explica: l.explica, exento: false });
  const pendientes: string[] = [];
  if (falta > 0.004) {
    pendientes.push(`Quedan ${pesosRD(falta)} de préstamos que no alcanzaron: siguen como saldo pendiente del empleado.`);
    avisos.push({ clave: 'saldo_prestamo', texto: `Los derechos adquiridos no alcanzan para el préstamo: quedan ${pesosRD(falta)} pendientes.`, bloquea: false });
  }
  if (e.causa === 'renuncia' && !e.preavisoDado)
    avisos.push({ clave: 'sin_preaviso', texto: 'Renunció sin dar el preaviso: se anota y no se le descuenta (D3).', bloquea: false });

  // 4 · El recibo: lo exento suma al bruto y al neto, no a lo cotizable ni a lo gravable
  const todas = [...lineas.filter((l) => l.tipo === 'ingreso'), ...exentos, ...lineas.filter((l) => l.tipo === 'descuento'), ...prestamos];
  const bruto = r2(todas.filter((l) => l.tipo === 'ingreso').reduce((s, l) => s + l.monto, 0));
  const descuentos = r2(todas.filter((l) => l.tipo === 'descuento').reduce((s, l) => s + l.monto, 0));
  return {
    recibo: { ...base, lineas: todas, bruto, descuentos, neto: r2(bruto - descuentos), avisos, cuotasCobradas: cobradas, cuotasCorridas: [] },
    renglones, pendientes,
    referencia: e.causa === 'mutuo' ? { preaviso: monPre, cesantia: monCes } : null,
  };
}
