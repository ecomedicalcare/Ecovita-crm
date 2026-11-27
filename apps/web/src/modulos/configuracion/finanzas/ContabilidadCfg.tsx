import { Link } from 'react-router-dom';
import { Icono, Interruptor } from '@/kit';
import { Tarjeta } from '../empresa/piezas';
import { MarcoSeccion, useSeccion } from '../secciones/useSeccion';
import './finanzas.css';

/**
 * Configuraciones › Finanzas › Contabilidad (fin-8a; «Ajustes» de la Contabilidad del CRM): en un solo lugar, el diario y
 * las cuentas de cada asiento automático (cobros de citas, facturas de venta y sus cobros, gastos pagados, movimientos de caja y banco, cierre del año),
 * si se exige un período abierto, y la IA de Gasto Express (fotos, dictado y tope diario). Las cuentas de Compras están
 * en su propia sección. Si el plan de cuentas está vacío, se ofrece cargar el catálogo base.
 */
type Op = { id: number; lbl: string };
export function ContabilidadCfg() {
  const s = useSeccion('contabilidad');
  const ex = (s.d?.extra ?? {}) as { cuentas?: Op[]; diarios?: Op[] };
  const sel = (k: string, l: string, ops: Op[] = [], vacio: string, ayuda?: string) => <label className="ck-field"><span className="ck-lbl">{l}</span>
    <select className="ck-select" value={s.b<number>(k)} onChange={(e) => s.poner(k, Number(e.target.value))}><option value={0}>{vacio}</option>{ops.map((o) => <option key={o.id} value={o.id}>{o.lbl}</option>)}</select>
    {ayuda && <small className="cfg-hint">{ayuda}</small>}</label>;
  const vacio = s.d && !(ex.cuentas?.length);
  return (
    <MarcoSeccion s={s} titulo="Contabilidad">{() => <>
      {vacio && <p className="ck-card cfg-aviso-ctb"><Icono n="info" /> El plan de cuentas está vacío. <Link to="/contabilidad?tab=cuentas">Carga el catálogo base para clínicas</Link>: crea las cuentas, los diarios y elige estas opciones solo.</p>}
      <Tarjeta id="cfgCtbIng" icono="hand-coins" tinte="emerald" titulo="Ingresos (cobros de citas)" desc="Debe caja o banco · Haber la «Cuenta de venta» de cada ítem">
        <div className="cfg-hub-grid">
          {sel('diario_ingresos_caja_id', 'Diario de cobros en efectivo (caja)', ex.diarios, 'Elegir…')}
          {sel('diario_ingresos_banco_id', 'Diario de cobros por banco', ex.diarios, 'Elegir…', 'Tarjeta, transferencia y cheque')}
        </div>
      </Tarjeta>
      <Tarjeta id="cfgCtbVta" icono="receipt-text" tinte="teal" titulo="Facturas de venta y sus cobros" desc="Emitir: Debe por cobrar · Haber ingresos + ITBIS. Cobrar: Debe caja o banco · Haber por cobrar">
        <div className="cfg-hub-grid">
          {sel('vta_diario_id', 'Diario de ventas', ex.diarios, 'El de cobros en efectivo')}
          {sel('vta_cuenta_cxc_id', 'Clientes por cobrar', ex.cuentas, 'Elegir…', 'Activo: lo que deben los clientes')}
          {sel('vta_cuenta_ingresos_id', 'Ingresos por ventas', ex.cuentas, 'Elegir…', 'Si el ítem no tiene su «Cuenta de venta»')}
          {sel('vta_cuenta_itbis_id', 'ITBIS por pagar', ex.cuentas, 'Elegir…', 'Pasivo con la DGII (IT-1)')}
          {sel('vta_cuenta_itbis_nc_id', 'ITBIS de notas de crédito a más de 30 días', ex.cuentas, 'Elegir…', 'Gasto: ese ITBIS ya no rebaja el de la DGII')}
          {sel('vta_cuenta_descuentos_id', 'Descuentos concedidos', ex.cuentas, 'Rebajan el ingreso', 'Vacío = el ingreso se registra ya con el descuento')}
          {sel('vta_cuenta_cobro_efectivo_id', 'Cobros en efectivo', ex.cuentas, 'Elegir…', 'La caja donde entra el efectivo de Ventas')}
          {sel('vta_cuenta_cobro_tarjeta_id', 'Cobros con tarjeta', ex.cuentas, 'Elegir…', 'Tarjetas por liquidar o el banco')}
          {sel('vta_cuenta_cobro_banco_id', 'Transferencias, cheques y otros', ex.cuentas, 'Elegir…')}
          {sel('vta_cuenta_cobro_seguro_id', 'Cobros a seguros (ARS)', ex.cuentas, 'Elegir…', 'ARS por cobrar')}
        </div>
        <p className="cfg-hint"><Icono n="info" /> Lo facturado desde la Agenda no se asienta aquí: el cobro de la cita ya tiene su asiento. Sin estas cuentas las facturas se emiten igual y quedan en «Contabilizar pendientes» (Contabilidad › Resumen).</p>
      </Tarjeta>
      <Tarjeta id="cfgCtbGas" icono="receipt" tinte="rose" titulo="Gastos pagados" desc="Debe gasto (+ ITBIS adelantable) · Haber caja o banco">
        <div className="cfg-hub-grid">
          {sel('diario_gastos_id', 'Diario de gastos', ex.diarios, 'Elegir…')}
          {sel('cuenta_gastos_defecto_id', 'Cuenta de gastos general', ex.cuentas, 'Elegir…', 'Si el gasto o su concepto no tienen cuenta')}
          {sel('cuenta_itbis_compras_id', 'ITBIS pagado en compras (adelantable)', ex.cuentas, 'Va al costo del gasto', 'Vacío = el ITBIS se suma al gasto (clínica exenta)')}
        </div>
      </Tarjeta>
      <Tarjeta id="cfgCtbTes" icono="landmark" tinte="blue" titulo="Caja y bancos" desc="Movimientos manuales, transferencias y lo registrado desde la conciliación">
        <div className="cfg-hub-grid">{sel('diario_movimientos_id', 'Diario de movimientos de caja y banco', ex.diarios, 'El de gastos')}</div>
        <p className="cfg-hint"><Icono n="info" /> La cuenta contable de cada caja y banco se elige en Tesorería › Cuentas.</p>
      </Tarjeta>
      <Tarjeta id="cfgCtbCie" icono="calendar-check" tinte="violet" titulo="Períodos y cierre del año" desc="El resultado del año pasa a patrimonio con el asiento de cierre">
        <div className="cfg-hub-grid">
          {sel('cuenta_resultado_ejercicio_id', 'Cuenta «Resultado del ejercicio»', ex.cuentas, 'Elegir…', 'Patrimonio')}
          {sel('diario_cierre_id', 'Diario de cierre', ex.diarios, 'Elegir…')}
          <Interruptor etiqueta="Exigir que la fecha de un asiento tenga su período contable creado" checked={s.b<boolean>('contab_exigir_periodo')} onChange={(e) => s.poner('contab_exigir_periodo', e.target.checked)} />
        </div>
      </Tarjeta>
      <Tarjeta id="cfgCtbGx" icono="zap" tinte="amber" titulo="Gasto Express con IA" desc="La IA de Configuraciones › IA y APIs; sin IA se lee en el teléfono">
        <div className="cfg-hub-grid">
          <Interruptor etiqueta="Leer fotos y PDF de comprobantes con IA" checked={s.b<boolean>('gx_ia_activa')} onChange={(e) => s.poner('gx_ia_activa', e.target.checked)} />
          <Interruptor etiqueta="Entender lo dictado o escrito con IA" checked={s.b<boolean>('gx_ia_texto')} onChange={(e) => s.poner('gx_ia_texto', e.target.checked)} />
          <label className="ck-field"><span className="ck-lbl">Tope de lecturas con IA por persona y día</span><span className="cfg-sufijo"><input className="ck-input" type="number" min={0} max={1000}
            value={s.b<number>('gx_ia_tope_dia')} onChange={(e) => s.poner('gx_ia_tope_dia', Math.max(0, Math.min(1000, Number(e.target.value) || 0)))} /><em>lecturas</em></span>
            <small className="cfg-hint">0 = nunca usar la IA (todo se lee en el teléfono)</small></label>
        </div>
      </Tarjeta>
      <p className="cfg-hint"><Icono n="info" /> Las cuentas de Proveedores y retenciones están en <Link to="/configuracion/finanzas?s=compras">Finanzas › Compras</Link>; la cuenta de venta de cada servicio, en <Link to="/item">Ítems</Link>.</p>
    </>}</MarcoSeccion>
  );
}
