import { useEffect, useState } from 'react';
import { TIPOS_BIENES_606, TIPOS_RET_ISR, calcularCompra, ncfGastoValido, type FacturaCompra } from '@ecovita/shared';
import { Autocompletar, Boton, Icono, Interruptor, Modal, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/**
 * Registrar o editar una factura de proveedor con todo lo que pide el 606: proveedor (del maestro o escrito), RNC, NCF y
 * NCF modificado, tipo de bienes, fechas, servicios y bienes, ITBIS (al costo o adelantable), retenciones de ITBIS e ISR,
 * ISC, otros impuestos y propina; abajo el total, lo retenido y lo que se le paga al proveedor.
 */
const hoy = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
const masDias = (f: string, d: number) => new Date(new Date(`${f}T12:00:00Z`).getTime() + d * 86400_000).toISOString().slice(0, 10);
const num = (v: string) => Number(String(v).replace(/,/g, '')) || 0;

export function ModalCompra({ inicial, onCerrar }: { inicial: Partial<FacturaCompra>; onCerrar: (id: number | null) => void }) {
  const cat = useConsulta('/api/compras/catalogo', api.catalogo).datos, nuevo = !inicial.id;
  const t = (v: number | undefined) => (v ? String(v) : '');
  const [f, setF] = useState({ proveedor_id: inicial.proveedor_id ?? 0, proveedor: inicial.proveedor ?? '', rnc: inicial.rnc ?? '', ncf: inicial.ncf ?? '', ncf_modificado: inicial.ncf_modificado ?? '',
    tipo_bienes: inicial.tipo_bienes ?? '', fecha: inicial.fecha ?? hoy(), vence: inicial.vence ?? '', concepto_id: inicial.concepto_id ?? 0, cuenta_id: inicial.cuenta_id ?? 0,
    centro_costo_id: inicial.centro_costo_id ?? 0, servicios: t(inicial.servicios), bienes: t(inicial.bienes), itbis: t(inicial.itbis), itbis_costo: inicial.itbis_costo ?? true,
    ret_itbis_pct: inicial.ret_itbis_pct ?? 0, ret_isr_pct: inicial.ret_isr_pct ?? 0, isr_tipo: inicial.isr_tipo ?? '', isc: t(inicial.isc), otros: t(inicial.otros), propina: t(inicial.propina), notas: inicial.notas ?? '' });
  const [dup, setDup] = useState(false), [oc, setOc] = useState(false), [mas, setMas] = useState(Boolean(inicial.isc || inicial.otros || inicial.propina || inicial.ncf_modificado));
  const p = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  useEffect(() => { if (cat && nuevo) setF((x) => ({ ...x, tipo_bienes: x.tipo_bienes || cat.pred.tipo_bienes, itbis_costo: cat.pred.itbis_costo, vence: x.vence || masDias(x.fecha, cat.pred.dias_credito) })); }, [cat]); // eslint-disable-line react-hooks/exhaustive-deps
  const m = { servicios: num(f.servicios), bienes: num(f.bienes), itbis: num(f.itbis), ret_itbis_pct: f.ret_itbis_pct, ret_isr_pct: f.ret_isr_pct, isc: num(f.isc), otros: num(f.otros), propina: num(f.propina) };
  const c = calcularCompra(m), ncfMal = !!f.ncf && !ncfGastoValido(f.ncf), rncMal = !!f.rnc && ![9, 11].includes(f.rnc.replace(/\D/g, '').length);
  const tasaItbis = cat?.itbis.find((x) => x.pred && x.tasa > 0)?.tasa ?? 18;
  const ret = (tipo: string) => [0, ...(cat?.retenciones.filter((x) => x.tipo === tipo).map((x) => x.tasa) ?? [])];
  const elegir = (x: { id: number; nombre: string; rnc: string; dias_credito: number }) => setF((y) => ({ ...y, proveedor_id: x.id, proveedor: x.nombre, rnc: y.rnc || x.rnc, vence: nuevo && x.dias_credito ? masDias(y.fecha, x.dias_credito) : y.vence }));
  const ir = async () => {
    setOc(true);
    try { const r = await api.guardar({ ...f, ...m, id: inicial.id ?? 0, confirmar_duplicado: dup }); toast('ok', r.mensaje); onCerrar(r.id ?? inicial.id ?? null); }
    catch (e) { const x = e as Error & { codigo?: string }; toast(x.codigo === 'duplicado' ? 'warn' : 'error', x.message); } finally { setOc(false); }
  };
  const monto = (k: 'servicios' | 'bienes' | 'itbis' | 'isc' | 'otros' | 'propina', l: string, extra?: React.ReactNode) => <label className="ck-field"><span className="ck-lbl">{l}</span>
    <span className="cp-monto"><input className="ck-input vt-num" inputMode="decimal" placeholder="0.00" value={f[k]} onChange={(e) => p(k, e.target.value.replace(/[^\d.,]/g, ''))} />{extra}</span></label>;
  const sel = (k: 'concepto_id' | 'cuenta_id' | 'centro_costo_id', l: string, ops: { id: number; nombre: string; codigo?: string }[] = [], vacio = '—') => <label className="ck-field"><span className="ck-lbl">{l}</span>
    <select className="ck-select" value={f[k]} onChange={(e) => p(k, Number(e.target.value))}><option value={0}>{vacio}</option>{ops.map((o) => <option key={o.id} value={o.id}>{o.codigo ? `${o.codigo} · ` : ''}{o.nombre}</option>)}</select></label>;
  return (
    <Modal abierto onCerrar={() => onCerrar(null)} titulo={nuevo ? 'Registrar factura de proveedor' : `Compra ${inicial.numero ?? ''}`} subtitulo="Con su NCF y retenciones: entra sola en el 606" icono="file-text" tamano="lg"
      onSubmit={(e) => { e.preventDefault(); void ir(); }}
      pie={<><Boton variante="ghost" onClick={() => onCerrar(null)}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={oc} disabled={oc || ncfMal || rncMal || !(m.servicios + m.bienes > 0) || !f.proveedor.trim()} onClick={() => void ir()}>Guardar · {api.dinero(c.total)}</Boton></>}>
      <div className="ck-apilado">
        <div className="ck-grid ck-grid--4 ts-gform">
          <label className="ck-field ts-g2"><span className="ck-lbl">Proveedor</span>
            <Autocompletar<{ id: number; nombre: string; rnc: string; dias_credito: number }> texto={f.proveedor} onTexto={(v) => setF((y) => ({ ...y, proveedor: v, proveedor_id: 0 }))} minimo={1} placeholder="Busca o escribe el proveedor" aria-label="Proveedor"
              buscar={async (q) => (cat?.proveedores ?? []).filter((x) => `${x.nombre} ${x.rnc}`.toLowerCase().includes(q.toLowerCase())).slice(0, 8)}
              pintar={(x) => <span className="cp-ac"><b>{x.nombre}</b>{x.rnc && <small>{x.rnc}</small>}</span>} elegir={elegir} vacio={() => 'No está en Contactos: se guarda con el nombre escrito.'} /></label>
          <label className="ck-field"><span className="ck-lbl">RNC / cédula</span><input className="ck-input" inputMode="numeric" maxLength={13} value={f.rnc} onChange={(e) => p('rnc', e.target.value)} />{rncMal && <small className="vt-mal">9 u 11 dígitos</small>}</label>
          <label className="ck-field"><span className="ck-lbl">NCF / e-CF</span><input className="ck-input" maxLength={13} placeholder="B0100000001" value={f.ncf} onChange={(e) => p('ncf', e.target.value.replace(/\s+/g, '').toUpperCase())} />{ncfMal && <small className="vt-mal">B + 10 dígitos o E + 12</small>}</label>
          <label className="ck-field"><span className="ck-lbl">Fecha</span><input className="ck-input" type="date" max={hoy()} value={f.fecha} onChange={(e) => p('fecha', e.target.value)} /></label>
          <label className="ck-field"><span className="ck-lbl">Vence</span><input className="ck-input" type="date" min={f.fecha} value={f.vence} onChange={(e) => p('vence', e.target.value)} /></label>
          <label className="ck-field ts-g2"><span className="ck-lbl">Tipo de bienes y servicios (606)</span><select className="ck-select" value={f.tipo_bienes} onChange={(e) => p('tipo_bienes', e.target.value)}>
            {TIPOS_BIENES_606.map(([k, x]) => <option key={k} value={k}>{k} · {x}</option>)}</select></label>
          {monto('servicios', 'Monto en servicios')}
          {monto('bienes', 'Monto en bienes')}
          {monto('itbis', 'ITBIS facturado', <button type="button" className="ck-chip cp-calc" title={`Calcular el ${tasaItbis} %`} onClick={() => p('itbis', String(Math.round((m.servicios + m.bienes) * tasaItbis) / 100))}>{tasaItbis} %</button>)}
          <div className="ck-field cp-costo"><Interruptor etiqueta="ITBIS al costo" checked={f.itbis_costo} onChange={(e) => p('itbis_costo', e.target.checked)} /><small className="ck-hint">{f.itbis_costo ? 'No se adelanta (exento)' : 'Se adelanta en el IT-1'}</small></div>
          <label className="ck-field"><span className="ck-lbl">Retención de ITBIS</span><select className="ck-select" value={f.ret_itbis_pct} onChange={(e) => p('ret_itbis_pct', Number(e.target.value))}>
            {[...new Set(ret('ret_itbis'))].map((x) => <option key={x} value={x}>{x ? `${x} % del ITBIS` : 'Sin retención'}</option>)}</select></label>
          <label className="ck-field"><span className="ck-lbl">Retención de ISR</span><select className="ck-select" value={f.ret_isr_pct} onChange={(e) => p('ret_isr_pct', Number(e.target.value))}>
            {[...new Set(ret('ret_isr'))].map((x) => <option key={x} value={x}>{x ? `${x} % del monto` : 'Sin retención'}</option>)}</select></label>
          {f.ret_isr_pct > 0 && <label className="ck-field ts-g2"><span className="ck-lbl">Tipo de retención ISR (606)</span><select className="ck-select" value={f.isr_tipo} onChange={(e) => p('isr_tipo', e.target.value)}>
            <option value="">Elegir…</option>{TIPOS_RET_ISR.map(([k, x]) => <option key={k} value={k}>{k} · {x}</option>)}</select></label>}
          {sel('concepto_id', 'Concepto', cat?.conceptos)}
          {sel('cuenta_id', 'Cuenta del gasto', cat?.cuentas, 'La del concepto')}
          {sel('centro_costo_id', 'Centro de costo', cat?.centros)}
        </div>
        <details className="cp-mas" open={mas} onToggle={(e) => setMas((e.target as HTMLDetailsElement).open)}>
          <summary><Icono n="plus" /> ISC, otros impuestos, propina y NCF modificado</summary>
          <div className="ck-grid ck-grid--4 ts-gform">{monto('isc', 'ISC')}{monto('otros', 'Otros impuestos o tasas')}{monto('propina', 'Propina legal')}
            <label className="ck-field"><span className="ck-lbl">NCF modificado</span><input className="ck-input" maxLength={13} placeholder="Si es nota de crédito/débito" value={f.ncf_modificado} onChange={(e) => p('ncf_modificado', e.target.value.replace(/\s+/g, '').toUpperCase())} /></label></div>
        </details>
        <label className="ck-field"><span className="ck-lbl">Nota</span><textarea className="ck-textarea" rows={2} maxLength={1000} value={f.notas} onChange={(e) => p('notas', e.target.value)} /></label>
        <div className="cp-resumen" aria-live="polite">
          <span><small>Total facturado</small><b>{api.dinero(c.total)}</b></span>
          <span><small>Retenido (va a la DGII)</small><b>{api.dinero(c.itbis_retenido + c.isr_retenido)}</b></span>
          <span className="is-acc"><small>A pagar al proveedor</small><b>{api.dinero(c.a_pagar)}</b></span>
        </div>
        <Interruptor etiqueta="Guardar aunque el NCF se repita" checked={dup} onChange={(e) => setDup(e.target.checked)} />
      </div>
    </Modal>
  );
}
