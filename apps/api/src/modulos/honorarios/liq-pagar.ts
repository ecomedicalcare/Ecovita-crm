import { nombreMesLiq, motivoNoPagarLiq, pagarLiqSchema, retencionNueva } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, tx } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarPagoCompra } from '../compras/pagos';
import { exigir, validar, type Quien } from '../nomina/comun';
import { registrarLog } from '../perfil/registro';
import { dinero } from '../tesoreria/comun';
import { M } from './comun';
import { tasaRetencion } from './liq-calcular';
import { ajustarRetencion, compraDeLiq } from './liq-compra';
import { leerLiquidacion, paga } from './liq-leer';

/**
 * Pagar una liquidación (hon-3b, L8 y L10): el pago de siempre de Compras, desde caja o banco, parcial o total. Antes del
 * primer pago se confirma la retención con la tasa vigente a la fecha del pago; si cambió, se avisa y, al confirmar, se
 * rehacen el neto y la compra. Paga quien tiene «Pagar nómina». «Pagada» llega sola cuando la compra queda saldada.
 */
export async function pagarLiquidacion(q: Quien, i: unknown, p: Peticion) {
  exigir(q, 'puede_pagar_nomina', 'Pagar pide el permiso «Pagar nómina».');
  const x = validar(pagarLiqSchema, i);
  const r = await tx(async (c) => {
    await ej(`SELECT 1 FROM nomina.honorario_liquidaciones WHERE id = :id FOR UPDATE`, { id: x.id }, c);
    const l = await leerLiquidacion(x.id, c);
    const compra = await compraDeLiq(c, l.compra_id);
    const no = motivoNoPagarLiq({ estado: l.estado, compra }, paga(q));
    if (no) throw new HttpError(409, no, 'pagar');
    let ajuste: string | null = null;
    if (l.persona === 'fisica' && compra && compra.pagado === 0) {
      const tasa = await tasaRetencion(x.fecha, c);
      if (tasa !== l.retencion_pct) {
        const n = retencionNueva(l.bruto, l.persona, tasa);
        if (!x.confirmar_tasa) throw new HttpError(409, `La retención vigente el ${x.fecha} es ${tasa} %, no ${l.retencion_pct} %. `
          + `La retención pasa a ${dinero(n.retencion)} y el neto a ${dinero(n.neto)}. Confirme para ajustarla y pagar.`, 'tasa');
        await ajustarRetencion(c, l, tasa, q.uid);
        ajuste = `retención ajustada de ${l.retencion_pct} % a ${tasa} %`;
      }
    }
    const pago = await registrarPagoCompra(c, q.uid, l.compra_id!, { monto: x.monto, fecha: x.fecha, ot: x.origen.split(':')[0] as 'caja' | 'banco',
      oi: Number(x.origen.split(':')[1]), forma: x.forma ?? (x.origen.startsWith('caja') ? '01' : '02'), ref: x.referencia || null });
    return { l, pago, ajuste };
  });
  const { l, pago, ajuste } = r;
  await registrarLog(q.uid, 'pagar_liquidacion_honorarios', M, `Pagó ${dinero(x.monto)} de ${l.numero} (${l.medico}, ${nombreMesLiq(l.mes)}) desde ${pago.origen}`
    + `${ajuste ? `; ${ajuste}` : ''}`, p, { referencia: l.id, nuevos: { monto: x.monto, compra: pago.numero, saldo: pago.saldo } });
  return { mensaje: `Pago registrado desde «${pago.origen}».${ajuste ? ` Se ajustó la ${ajuste.replace('retención ajustada', 'retención')}.` : ''}`
    + `${pago.saldo > 0 ? ` Queda ${dinero(pago.saldo)}.` : ' La liquidación quedó pagada.'}` };
}
