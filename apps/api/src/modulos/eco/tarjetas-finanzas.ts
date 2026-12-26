import { ajustesEcf } from '../fiscal/ecf/estado';
import { enCache } from '../tablero/cache';
import type { Quien } from '../agenda/comun';
import { cuentasPorCobrar } from '../tesoreria/antiguedad';
import { ecfPorRevisar } from './datos-finanzas';
import type { SinPregunta } from './tarjetas';

/** eco-2 · Las dos tarjetas de dinero de la esfera, con las cuentas de Tesorería y de la facturación electrónica. */
const num = (v: number) => Math.round(v).toLocaleString('en-US');
const pesos = (v: number) => `RD$ ${num(v)}`;
const de = (c: number, uno: string, varios: string) => `${num(c)} ${c === 1 ? uno : varios}`;

export async function porCobrar(q: Quien): Promise<SinPregunta> {
  const c = await enCache('eco:por-cobrar', 60_000, () => cuentasPorCobrar(q, null)), t = c.tramos, total = Math.round(c.total);
  const facturas = c.proveedores.reduce((s, x) => s + x.n, 0), vencido = c.total - t.por_vencer;
  const tramos = [['A tiempo', t.por_vencer], ['Hasta 30 días', t.d0_30], ['De 31 a 60 días', t.d31_60], ['Más de 60 días', t.d61_90 + t.d90]] as const;
  return {
    clave: 'por_cobrar', titulo: 'Por cobrar', valor: total, dinero: true, texto: facturas === 1 ? 'en 1 factura' : `en ${num(facturas)} facturas`, aviso: vencido >= 1,
    detalle: !facturas ? 'Todo cobrado' : vencido < 1 ? 'Nada con atraso' : t.por_vencer < 1 ? 'Con atraso' : 'Parte con atraso',
    frase: facturas ? `Te deben ${num(total)} pesos en ${de(facturas, 'factura', 'facturas')}.` : 'Nadie te debe dinero.',
    filas: tramos.filter(([, v]) => v >= 1).map(([txt, v]) => ({ txt, valor: pesos(v) })),
    accion: { tipo: 'ir', ruta: '/ventas?vista=por_cobrar', txt: 'Ver por cobrar' },
  };
}

/** Solo sale si hay algo que atender: un e-CF rechazado o sin respuesta de la DGII. */
export async function facturaElectronica(): Promise<SinPregunta | null> {
  const a = await ajustesEcf(), r = await ecfPorRevisar(a.ambiente), total = r.rechazados.length + r.atascados.length;
  return total ? {
    clave: 'ecf', titulo: 'e-CF', valor: total, dinero: false, texto: 'por atender', aviso: true,
    detalle: r.rechazados.length ? de(r.rechazados.length, 'rechazada', 'rechazadas') : 'Sin respuesta de la DGII',
    frase: `Hay ${de(total, 'factura electrónica', 'facturas electrónicas')} por atender.`,
    filas: [...r.rechazados.map((txt) => ({ txt, valor: 'rechazada' })), ...r.atascados.map((txt) => ({ txt, valor: 'sin respuesta' }))].slice(0, 4),
    accion: { tipo: 'ir', ruta: '/ventas', txt: 'Abrir Ventas' },
  } : null;
}
