import { TIPOS_BIENES_606 } from '@ecovita/shared';
import { Campo, CampoNumero, Icono, Interruptor, Seleccion } from '@/kit';
import { Tarjeta } from '../empresa/piezas';
import { MarcoSeccion, useSeccion } from '../secciones/useSeccion';
import { AYUDA, CAMPOS } from '../clases';

/**
 * Configuraciones › Finanzas › Compras (fin-7c1): las cuentas del asiento de una factura de proveedor (Proveedores por
 * pagar, ITBIS e ISR retenidos), su diario, y lo que se propone al registrar: ITBIS al costo, tipo de bienes del 606,
 * días de crédito y el prefijo del número. Sin cuentas, las compras se guardan igual pero sin asiento.
 */
type Op = { id: number; lbl: string };
export function ComprasCfg() {
  const s = useSeccion('compras');
  const ex = (s.d?.extra ?? {}) as { cuentas?: Op[]; diarios?: Op[] };
  const sel = (k: string, l: string, ops: Op[] = [], vacio: string, ayuda?: string) => <Seleccion etiqueta={l} ayuda={ayuda} valor={String(s.b<number>(k))}
    onCambiar={(v) => s.poner(k, Number(v))} opciones={[{ valor: '0', etiqueta: vacio }, ...ops.map((o) => ({ valor: String(o.id), etiqueta: o.lbl }))]} />;
  const faltan = !s.b<number>('cmp_cuenta_cxp_id');
  return (
    <MarcoSeccion s={s} titulo="compras">{() => <>
      <Tarjeta id="cfgCmpCtas" icono="book-open" tinte="violet" titulo="Asiento de cada factura de proveedor" desc="Debe gasto (+ ITBIS adelantable) · Haber Proveedores por pagar + retenciones">
        <div className={CAMPOS}>
          {sel('cmp_cuenta_cxp_id', 'Proveedores por pagar', ex.cuentas, 'Elegir…', 'Pasivo: lo que se le debe al proveedor')}
          {sel('cmp_diario_id', 'Diario de compras', ex.diarios, 'El de gastos', 'Si no eliges, se usa el diario de gastos')}
          {sel('cmp_cuenta_ret_itbis_id', 'ITBIS retenido por pagar', ex.cuentas, 'Elegir…', 'Pasivo con la DGII (IT-1)')}
          {sel('cmp_cuenta_ret_isr_id', 'ISR retenido por pagar', ex.cuentas, 'Elegir…', 'Pasivo con la DGII (IR-17)')}
        </div>
        {faltan && <p className={AYUDA}><Icono n="triangle-alert" /> Sin la cuenta de Proveedores las compras se registran y se pagan, pero sin asiento contable.</p>}
      </Tarjeta>
      <Tarjeta id="cfgCmpPred" icono="sliders-horizontal" tinte="amber" titulo="Al registrar una compra" desc="Lo que se propone; cada factura lo puede cambiar">
        <div className={CAMPOS}>
          <Interruptor etiqueta="El ITBIS pagado va al costo (servicios de salud exentos)" checked={s.b<boolean>('cmp_itbis_costo')} onChange={(e) => s.poner('cmp_itbis_costo', e.target.checked)} />
          <Seleccion etiqueta="Tipo de bienes y servicios (606)" valor={s.b<string>('cmp_tipo_bienes')} onCambiar={(v) => s.poner('cmp_tipo_bienes', v)}
            opciones={TIPOS_BIENES_606.map(([k, t]) => ({ valor: k, etiqueta: `${k} · ${t}` }))} />
          <CampoNumero etiqueta="Días de crédito si el proveedor no tiene" unidad="días" min={0} max={365} valor={s.b<number>('cmp_dias_credito')}
            onCambiar={(v) => s.poner('cmp_dias_credito', Math.max(0, Math.min(365, Number(v) || 0)))} />
          <Campo etiqueta="Prefijo del número" ayuda={<>Ej.: {s.b<string>('cmp_prefijo') || 'CP'}-00001</>} maxLength={6} value={s.b<string>('cmp_prefijo')} onChange={(e) => s.poner('cmp_prefijo', e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
        </div>
        <p className={AYUDA}><Icono n="info" /> Una clínica que solo presta servicios de salud (exentos) no puede adelantar el ITBIS de sus compras: va al costo. Si tienes ventas gravadas, consúltalo con tu contador.</p>
      </Tarjeta>
    </>}</MarcoSeccion>
  );
}
