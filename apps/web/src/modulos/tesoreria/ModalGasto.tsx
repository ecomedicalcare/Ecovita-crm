import { useState } from 'react';
import { ncfGastoValido, type Gasto } from '@ecovita/shared';
import { Alternar, Apilado, Boton, Campo, CampoArea, CampoControl, CampoNumero, Fecha, Interruptor, Modal, Seleccion, toast } from '@/kit';
import { ANCHO, NOTA, REJILLA } from './clases';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/**
 * Registrar o editar un gasto (formulario «Gasto» del CRM): fecha y vencimiento, proveedor, RNC y NCF validados, concepto,
 * centro de costo, monto + ITBIS = total, cuenta contable, estado y, si está pagado, de dónde salió el dinero.
 */
const hoy = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
export function ModalGasto({ inicial, onCerrar }: { inicial: Partial<Gasto>; onCerrar: (ok: boolean) => void }) {
  const cat = useConsulta('/api/tesoreria/catalogo', api.catalogo).datos;
  const [f, setF] = useState({ id: inicial.id ?? 0, fecha: inicial.fecha ?? hoy(), vence: inicial.vence ?? '', proveedor: inicial.proveedor ?? '', rnc: inicial.rnc ?? '', ncf: inicial.ncf ?? '',
    concepto_id: inicial.concepto_id ?? 0, centro_costo_id: inicial.centro_costo_id ?? 0, monto: inicial.monto ?? 0, itbis: inicial.itbis ?? 0, cuenta_id: inicial.cuenta_id ?? 0,
    estado: inicial.estado ?? 'pendiente', pago_origen: inicial.pago_origen ?? '', tipo_pago_id: inicial.tipo_pago_id ?? 0, descripcion: inicial.descripcion ?? '' });
  const [dup, setDup] = useState(false), [oc, setOc] = useState(false);
  const p = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const total = Math.round((Number(f.monto) + Number(f.itbis)) * 100) / 100, ncfMal = !!f.ncf && !ncfGastoValido(f.ncf.replace(/\s+/g, ''));
  const ir = async () => {
    setOc(true);
    try { toast('ok', (await api.guardarGasto({ ...f, confirmar_duplicado: dup })).mensaje); onCerrar(true); }
    catch (e) { const x = e as Error & { codigo?: string }; toast(x.codigo === 'duplicado' ? 'warn' : 'error', x.message); } finally { setOc(false); }
  };
  const sel = (k: 'concepto_id' | 'centro_costo_id' | 'cuenta_id' | 'tipo_pago_id', l: string, ops: { id: number; nombre: string; codigo?: string }[] = [], vacio = '—') =>
    <Seleccion etiqueta={l} valor={String(f[k] || '')} onCambiar={(v) => p(k, Number(v) || 0)}
      opciones={[{ valor: '', etiqueta: vacio }, ...ops.map((o) => ({ valor: String(o.id), etiqueta: `${o.codigo ? `${o.codigo} · ` : ''}${o.nombre}` }))]} />;
  return (
    <Modal abierto onCerrar={() => onCerrar(false)} titulo={f.id ? `Gasto ${inicial.numero ?? ''}` : 'Registrar gasto'} subtitulo={f.id && inicial.asiento ? `Asiento ${inicial.asiento}` : 'Con su comprobante fiscal y de dónde salió el dinero'}
      icono="receipt" tamano="lg" onSubmit={(e) => { e.preventDefault(); void ir(); }}
      pie={<><Boton variante="ghost" onClick={() => onCerrar(false)}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={oc} disabled={oc || !(Number(f.monto) > 0) || ncfMal || (f.estado === 'pagado' && !f.pago_origen)} onClick={() => void ir()}>Guardar {total > 0 ? api.dinero(total) : ''}</Boton></>}>
      <Apilado>
        <div className={REJILLA}>
          <Fecha etiqueta="Fecha" valor={f.fecha} onCambiar={(v) => p('fecha', v)} />
          <Fecha etiqueta="Vence el (opcional)" min={f.fecha} valor={f.vence} onCambiar={(v) => p('vence', v)} />
          <Campo etiqueta="Proveedor" className={ANCHO} maxLength={200} value={f.proveedor} onChange={(e) => p('proveedor', e.target.value)} />
          <Campo etiqueta="RNC / cédula" inputMode="numeric" maxLength={13} value={f.rnc} onChange={(e) => p('rnc', e.target.value)} />
          <Campo etiqueta="NCF / e-CF" maxLength={13} value={f.ncf} placeholder="B0100000001" onChange={(e) => p('ncf', e.target.value.toUpperCase())} error={ncfMal ? 'Escribe B + 10 dígitos, o E + 12 si es e-CF.' : null} />
          {sel('concepto_id', 'Concepto', cat?.conceptos.filter((c) => c.tipo !== 'ingreso'))}
          {sel('centro_costo_id', 'Centro de costo', cat?.centros)}
          <CampoNumero etiqueta="Monto (sin ITBIS)" unidad="RD$" decimales min={0} valor={f.monto || ''} onCambiar={(v) => p('monto', Number(v))} />
          <CampoNumero etiqueta="ITBIS" unidad="RD$" decimales min={0} valor={f.itbis || ''} onCambiar={(v) => p('itbis', Number(v))} />
          <div className="grid content-end gap-2"><span className="text-sm font-medium">Total</span><b className="text-xl text-primary tabular-nums dark:text-primary-claro" aria-live="polite">{api.dinero(total)}</b></div>
          {sel('cuenta_id', 'Cuenta contable del gasto', cat?.cuentas, 'La del concepto')}
        </div>
        <CampoControl etiqueta="Estado"><Alternar etiqueta="Estado del gasto" valor={f.estado} onCambiar={(v) => p('estado', v as typeof f.estado)}
          opciones={[{ valor: 'pendiente', etiqueta: 'Pendiente de pago', icono: 'hourglass' }, { valor: 'pagado', etiqueta: 'Pagado', icono: 'circle-check' }, { valor: 'anulado', etiqueta: 'Anulado', icono: 'ban' }]} /></CampoControl>
        {f.estado === 'pagado' && <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Seleccion etiqueta="Pagado desde" valor={f.pago_origen} placeholder="Elige la caja o el banco…" obligatorio
            onCambiar={(v) => p('pago_origen', v)} opciones={(cat?.origenes ?? []).map((o) => ({ valor: o.valor, etiqueta: `${o.nombre} · ${api.dinero(o.saldo)}` }))} />
          {sel('tipo_pago_id', 'Tipo de pago', cat?.tipos_pago)}</div>}
        <CampoArea etiqueta="Nota" rows={2} maxLength={1000} contador="cerca" value={f.descripcion} onChange={(e) => p('descripcion', e.target.value)} />
        <Interruptor etiqueta="Guardar aunque el NCF se repita" checked={dup} onChange={(e) => setDup(e.target.checked)} />
        {f.estado === 'pagado' && <p className={NOTA}>Al guardarlo pagado se descuenta de la caja o el banco y se crea su asiento. Si luego lo anulas o lo vuelves a pendiente, se revierte.</p>}
      </Apilado>
    </Modal>
  );
}
