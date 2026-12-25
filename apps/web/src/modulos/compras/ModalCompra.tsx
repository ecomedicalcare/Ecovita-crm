import { useEffect, useState } from 'react';
import { TIPOS_BIENES_606, TIPOS_RET_ISR, calcularCompra, ncfGastoValido, type FacturaCompra } from '@ecovita/shared';
import { Apilado, Autocompletar, Boton, Campo, CampoArea, CampoControl, Fecha, Icono, Interruptor, Modal, Seleccion, toast } from '@/kit';
import { cn } from '@/lib/utils';
import { ANCHO, CAJA_ACENTO, CAJA_RESUMEN, PLEGABLE, REJILLA, SUB } from '../tesoreria/clases';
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
  const monto = (k: 'servicios' | 'bienes' | 'itbis' | 'isc' | 'otros' | 'propina', l: string, extra?: React.ReactNode) => <div className="flex min-w-0 items-end gap-2">
    <Campo etiqueta={l} className="min-w-0 flex-1" claseEntrada="tabular-nums" inputMode="decimal" placeholder="0.00" value={f[k]} onChange={(e) => p(k, e.target.value.replace(/[^\d.,]/g, ''))} />{extra}</div>;
  const sel = (k: 'concepto_id' | 'cuenta_id' | 'centro_costo_id', l: string, ops: { id: number; nombre: string; codigo?: string }[] = [], vacio = '—') => <Seleccion etiqueta={l} valor={String(f[k] || '')}
    onCambiar={(v) => p(k, Number(v) || 0)} opciones={[{ valor: '', etiqueta: vacio }, ...ops.map((o) => ({ valor: String(o.id), etiqueta: `${o.codigo ? `${o.codigo} · ` : ''}${o.nombre}` }))]} />;
  const pct = (k: 'ret_itbis_pct' | 'ret_isr_pct', l: string, tipo: string, de: string) => <Seleccion etiqueta={l} valor={String(f[k])} onCambiar={(v) => p(k, Number(v))}
    opciones={[...new Set(ret(tipo))].map((x) => ({ valor: String(x), etiqueta: x ? `${x} % ${de}` : 'Sin retención' }))} />;
  return (
    <Modal abierto onCerrar={() => onCerrar(null)} titulo={nuevo ? 'Registrar factura de proveedor' : `Compra ${inicial.numero ?? ''}`} subtitulo="Con su NCF y retenciones: entra sola en el 606" icono="file-text" tamano="lg"
      onSubmit={(e) => { e.preventDefault(); void ir(); }}
      pie={<><Boton variante="ghost" onClick={() => onCerrar(null)}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={oc} disabled={oc || ncfMal || rncMal || !(m.servicios + m.bienes > 0) || !f.proveedor.trim()} onClick={() => void ir()}>Guardar · {api.dinero(c.total)}</Boton></>}>
      <Apilado>
        <div className={REJILLA}>
          <CampoControl etiqueta="Proveedor" ancho>
            <Autocompletar<{ id: number; nombre: string; rnc: string; dias_credito: number }> texto={f.proveedor} onTexto={(v) => setF((y) => ({ ...y, proveedor: v, proveedor_id: 0 }))} minimo={1} placeholder="Busca o escribe el proveedor"
              buscar={async (q) => (cat?.proveedores ?? []).filter((x) => `${x.nombre} ${x.rnc}`.toLowerCase().includes(q.toLowerCase())).slice(0, 8)}
              pintar={(x) => <span className="grid"><b>{x.nombre}</b>{x.rnc && <small className={SUB}>{x.rnc}</small>}</span>} elegir={elegir} vacio={() => 'No está en Contactos: se guarda con el nombre escrito.'} />
          </CampoControl>
          <Campo etiqueta="RNC / cédula" inputMode="numeric" maxLength={13} value={f.rnc} onChange={(e) => p('rnc', e.target.value)} error={rncMal ? 'El RNC lleva 9 dígitos y la cédula 11.' : null} />
          <Campo etiqueta="NCF / e-CF" maxLength={13} placeholder="B0100000001" value={f.ncf} onChange={(e) => p('ncf', e.target.value.replace(/\s+/g, '').toUpperCase())} error={ncfMal ? 'Escribe B + 10 dígitos, o E + 12 si es e-CF.' : null} />
          <Fecha etiqueta="Fecha" max={hoy()} valor={f.fecha} onCambiar={(v) => p('fecha', v)} />
          <Fecha etiqueta="Vence" min={f.fecha} valor={f.vence} onCambiar={(v) => p('vence', v)} />
          <Seleccion etiqueta="Tipo de bienes y servicios (606)" className={ANCHO} valor={f.tipo_bienes} onCambiar={(v) => p('tipo_bienes', v)} opciones={TIPOS_BIENES_606.map(([k, x]) => ({ valor: k, etiqueta: `${k} · ${x}` }))} />
          {monto('servicios', 'Monto en servicios')}
          {monto('bienes', 'Monto en bienes')}
          {monto('itbis', 'ITBIS facturado', <Boton variante="ghost" title={`Calcular el ${tasaItbis} %`} aria-label={`Calcular el ITBIS al ${tasaItbis} %`} onClick={() => p('itbis', String(Math.round((m.servicios + m.bienes) * tasaItbis) / 100))}>{tasaItbis} %</Boton>)}
          <div className="grid content-end gap-1"><Interruptor etiqueta="ITBIS al costo" checked={f.itbis_costo} onChange={(e) => p('itbis_costo', e.target.checked)} /><small className={SUB}>{f.itbis_costo ? 'No se adelanta (exento)' : 'Se adelanta en el IT-1'}</small></div>
          {pct('ret_itbis_pct', 'Retención de ITBIS', 'ret_itbis', 'del ITBIS')}
          {pct('ret_isr_pct', 'Retención de ISR', 'ret_isr', 'del monto')}
          {f.ret_isr_pct > 0 && <Seleccion etiqueta="Tipo de retención ISR (606)" className={ANCHO} valor={f.isr_tipo} placeholder="Elegir…" onCambiar={(v) => p('isr_tipo', v)} opciones={TIPOS_RET_ISR.map(([k, x]) => ({ valor: k, etiqueta: `${k} · ${x}` }))} />}
          {sel('concepto_id', 'Concepto', cat?.conceptos)}
          {sel('cuenta_id', 'Cuenta del gasto', cat?.cuentas, 'La del concepto')}
          {sel('centro_costo_id', 'Centro de costo', cat?.centros)}
        </div>
        <details className={PLEGABLE} open={mas} onToggle={(e) => setMas((e.target as HTMLDetailsElement).open)}>
          <summary><Icono n="plus" /> ISC, otros impuestos, propina y NCF modificado</summary>
          <div className={REJILLA}>{monto('isc', 'ISC')}{monto('otros', 'Otros impuestos o tasas')}{monto('propina', 'Propina legal')}
            <Campo etiqueta="NCF modificado" maxLength={13} placeholder="Si es nota de crédito/débito" value={f.ncf_modificado} onChange={(e) => p('ncf_modificado', e.target.value.replace(/\s+/g, '').toUpperCase())} /></div>
        </details>
        <CampoArea etiqueta="Nota" rows={2} maxLength={1000} contador="cerca" value={f.notas} onChange={(e) => p('notas', e.target.value)} />
        <div className="grid grid-cols-1 gap-2 md:grid-cols-3" aria-live="polite">
          <span className={CAJA_RESUMEN}><small>Total facturado</small><b>{api.dinero(c.total)}</b></span>
          <span className={CAJA_RESUMEN}><small>Retenido (va a la DGII)</small><b>{api.dinero(c.itbis_retenido + c.isr_retenido)}</b></span>
          <span className={cn(CAJA_RESUMEN, CAJA_ACENTO)}><small>A pagar al proveedor</small><b>{api.dinero(c.a_pagar)}</b></span>
        </div>
        <Interruptor etiqueta="Guardar aunque el NCF se repita" checked={dup} onChange={(e) => setDup(e.target.checked)} />
      </Apilado>
    </Modal>
  );
}
