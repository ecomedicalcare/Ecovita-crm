import { useEffect, useRef, useState } from 'react';
import { GX_CAPA, GX_METODOS, ncfGastoValido, type GxClasificacion, type GxLectura, type GxResumen, type GxVia } from '@ecovita/shared';
import { Alternar, Apilado, Boton, Campo, CampoControl, Codigo, Fecha, Icono, Interruptor, Modal, Seleccion, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Chip } from '@/components/ecognia/Chips';
import { cn } from '@/lib/utils';
import { ACCIONES, PLEGABLE, SUB } from '../tesoreria/clases';
import * as api from './api';

/**
 * «Confirma el gasto» (hoja del CRM): total grande con la miniatura del comprobante, concepto en chips (el sugerido marcado
 * con su «por qué»), pagado / por pagar, de qué caja o banco salió, cuenta contable si el concepto no tiene, proveedor y
 * fecha; RNC, NCF, ITBIS, centro y nota en «Datos fiscales». Al cambiar el proveedor se vuelve a clasificar.
 */
const hoy = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
/** Dos columnas desde la tableta. */
const DOS = 'grid grid-cols-1 gap-4 sm:grid-cols-2';
interface Props { r: GxResumen; lectura: GxLectura; via: GxVia; miniatura: string | null; onOtraFoto?: () => void; onCerrar: (guardado: { numero: string; mensaje: string } | null) => void }

export function HojaGasto({ r, lectura, via, miniatura, onOtraFoto, onCerrar }: Props) {
  const d = lectura.datos, c0 = lectura.clasificacion;
  const [f, setF] = useState({ total: d?.total ? String(d.total) : '', concepto_id: c0?.concepto_id || 0, estado: d?.pendiente ? 'pendiente' : 'pagado', origen: lectura.origen_sugerido ?? '',
    cuenta_id: c0?.cuenta_id || 0, centro_costo_id: c0?.centro_costo_id || 0, proveedor: d?.proveedor ?? '', fecha: d?.fecha ?? hoy(), rnc: d?.rnc ?? '', ncf: d?.ncf ?? '',
    itbis: d?.itbis ? String(d.itbis) : '', descripcion: d?.descripcion ?? '', metodo_pago: d?.metodo_pago ?? 'desconocido' });
  const [cl, setCl] = useState<GxClasificacion | null>(c0), [dup, setDup] = useState(false), [oc, setOc] = useState(false);
  const [mas, setMas] = useState(Boolean(d?.ncf || d?.rnc || d?.itbis)), totalRef = useRef<HTMLInputElement>(null), provAntes = useRef(f.proveedor);
  const p = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  useEffect(() => { if (!d?.total) totalRef.current?.focus(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const total = Number(String(f.total).replace(/,/g, '')) || 0, itbis = Number(String(f.itbis).replace(/,/g, '')) || 0;
  const ncfMal = !!f.ncf && !ncfGastoValido(f.ncf), rncMal = !!f.rnc && ![9, 11].includes(f.rnc.replace(/\D/g, '').length);
  const concepto = r.conceptos.find((c) => c.id === f.concepto_id), pideCuenta = Boolean(concepto) && !concepto!.cuenta_id && !r.cuenta_general;
  const reclasificar = async () => {
    if (f.proveedor.trim() === provAntes.current.trim()) return;
    provAntes.current = f.proveedor;
    try { const x = (await api.clasificar(f.proveedor, f.rnc, f.descripcion)).clasificacion; if (x.concepto_id) { setCl(x); setF((y) => ({ ...y, concepto_id: x.concepto_id, cuenta_id: x.cuenta_id || y.cuenta_id, centro_costo_id: x.centro_costo_id || y.centro_costo_id })); } } catch { /* sigue con lo elegido */ }
  };
  const ir = async () => {
    if (!(total > 0)) { toast('warn', 'Escribe el total del gasto.'); totalRef.current?.focus(); return; }
    if (f.estado === 'pagado' && !f.origen) { toast('warn', 'Elige de dónde salió el dinero.'); return; }
    setOc(true);
    try {
      const x = await api.guardar({ ...f, total, itbis, via, token: lectura.token, capa: cl?.capa ?? null, confirmar_duplicado: dup });
      onCerrar({ numero: x.numero, mensaje: x.mensaje });
    } catch (e) {
      const x = e as Error & { codigo?: string };
      if (x.codigo === 'duplicado') { setMas(true); toast('warn', `${x.message} Marca «Guardar aunque el NCF se repita» si de verdad es otro.`); } else toast('error', x.message);
    } finally { setOc(false); }
  };
  const motivo = cl && cl.concepto_id === f.concepto_id && cl.capa !== 'ninguna' ? cl : null;
  return (
    <Modal abierto onCerrar={() => onCerrar(null)} titulo="Confirma el gasto" icono="zap" tamano="lg"
      subtitulo={motivo ? <span className="inline-flex items-center gap-1 font-bold text-primary dark:text-primary-claro"><Icono n="sparkles" /> {GX_CAPA[motivo.capa]} · {motivo.motivo}</span> : lectura.fuente === 'ia' ? 'Leído con IA: revisa los montos antes de guardar.' : 'Revisa los datos y guarda.'}
      onSubmit={(e) => { e.preventDefault(); void ir(); }}
      pie={<>{onOtraFoto && <Boton variante="ghost" icono="camera" onClick={onOtraFoto}>Otra foto</Boton>}<span className={ACCIONES}><Boton variante="ghost" onClick={() => onCerrar(null)}>Cancelar</Boton>
        <Boton variante="primary" icono="check" ocupado={oc} disabled={oc || ncfMal || rncMal} onClick={() => void ir()}>Guardar gasto</Boton></span></>}>
      <Apilado>
        {(lectura.aviso || lectura.duplicado) && <Aviso tono="aviso">{[lectura.aviso, lectura.duplicado].filter(Boolean).join(' ')}</Aviso>}
        <div className="flex items-stretch gap-4">
          {miniatura && <button type="button" className="w-18 flex-none cursor-zoom-in overflow-hidden rounded-lg border border-border bg-card p-0" aria-label="Ver la foto completa" onClick={() => window.open(miniatura, '_blank', 'noopener')}>
            <img src={miniatura} alt="Comprobante" className="block size-full object-cover" /></button>}
          <label className="grid min-w-0 flex-1 gap-2"><span className="text-sm font-medium">Total pagado</span>
            <span className="flex items-baseline gap-2 rounded-md border border-border bg-primary/5 px-4 py-2 focus-within:border-primary focus-within:ring-3 focus-within:ring-ring/50">
              <b className="text-base text-muted-foreground">RD$</b>
              <input ref={totalRef} inputMode="decimal" placeholder="0.00" aria-label="Total del gasto" value={f.total} onChange={(e) => p('total', e.target.value.replace(/[^\d.,]/g, ''))}
                className="min-w-0 flex-1 border-0 bg-transparent text-3xl font-extrabold text-foreground tabular-nums outline-none" /></span></label>
        </div>
        <CampoControl etiqueta="Concepto">
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Concepto">
            {r.conceptos.slice(0, 14).map((c) => <Chip key={c.id} role="radio" aria-checked={f.concepto_id === c.id} seleccionado={f.concepto_id === c.id} onClick={() => p('concepto_id', c.id)}>{c.nombre}</Chip>)}
            {r.conceptos.length > 14 && <Seleccion aria-label="Otro concepto" className="min-w-36" placeholder="Otro…" valor={r.conceptos.slice(0, 14).some((c) => c.id === f.concepto_id) ? '' : String(f.concepto_id || '')}
              onCambiar={(v) => p('concepto_id', Number(v) || 0)} opciones={r.conceptos.slice(14).map((c) => ({ valor: String(c.id), etiqueta: c.nombre }))} />}
            {!r.conceptos.length && <small className={SUB}>No hay conceptos de gasto: créalos en Contabilidad.</small>}
          </div></CampoControl>
        <CampoControl etiqueta="¿Ya se pagó?">
          <Alternar etiqueta="Estado del gasto" valor={f.estado} onCambiar={(v) => p('estado', v)} opciones={[{ valor: 'pagado', etiqueta: 'Pagado', icono: 'circle-check' }, { valor: 'pendiente', etiqueta: 'Por pagar', icono: 'clock' }]} /></CampoControl>
        {f.estado === 'pagado' && <CampoControl etiqueta="Salió de" ayuda="Se descuenta de esa caja o cuenta y se crea el asiento contable.">
          <div className="grid gap-2">
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Caja o banco">
              {r.origenes.map((o) => { const falta = o.tipo === 'caja' && o.saldo + 0.004 < total; return (
                <Chip key={o.valor} role="radio" aria-checked={f.origen === o.valor} seleccionado={f.origen === o.valor} icono={o.tipo === 'caja' ? 'wallet' : 'landmark'} onClick={() => p('origen', o.valor)} title={falta ? 'El saldo de esta caja no alcanza' : undefined}>
                  {o.nombre} <b className={cn('tabular-nums', falta && 'text-destructive-texto')}>{api.dinero(o.saldo)}</b></Chip>); })}
              {!r.origenes.length && <small className={SUB}>No hay cajas ni bancos activos: créalos en Tesorería.</small>}
            </div>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Cómo se pagó">{GX_METODOS.map(([v, t, ic]) => <Chip key={v} role="radio" aria-checked={f.metodo_pago === v} seleccionado={f.metodo_pago === v} icono={ic}
              onClick={() => p('metodo_pago', f.metodo_pago === v ? 'desconocido' : v)}>{t}</Chip>)}</div>
          </div></CampoControl>}
        {pideCuenta && <Seleccion etiqueta="Cuenta contable" valor={String(f.cuenta_id || '')} placeholder="Elegir…" onCambiar={(v) => p('cuenta_id', Number(v) || 0)}
          ayuda="Este concepto no tiene cuenta. Puedes ponérsela en Contabilidad, o una general en Configuraciones." opciones={r.cuentas.map((x) => ({ valor: String(x.id), etiqueta: x.lbl }))} />}
        <div className={DOS}>
          <Campo etiqueta="Proveedor" maxLength={100} placeholder="¿A quién se le pagó?" value={f.proveedor} onChange={(e) => p('proveedor', e.target.value)} onBlur={() => void reclasificar()} />
          <Fecha etiqueta="Fecha" max={hoy()} valor={f.fecha} onCambiar={(v) => p('fecha', v)} />
        </div>
        <details className={PLEGABLE} open={mas} onToggle={(e) => setMas((e.target as HTMLDetailsElement).open)}>
          <summary><Icono n="receipt-text" /> Datos fiscales y nota {f.ncf && <Codigo>{f.ncf}</Codigo>}</summary>
          <Apilado>
            <div className={DOS}>
              <Campo etiqueta="RNC / cédula" inputMode="numeric" maxLength={13} placeholder="9 u 11 dígitos" value={f.rnc} onChange={(e) => p('rnc', e.target.value)} error={rncMal ? 'El RNC lleva 9 dígitos y la cédula 11.' : null} />
              <Campo etiqueta="NCF / e-CF" maxLength={13} placeholder="B0100000000" value={f.ncf} onChange={(e) => p('ncf', e.target.value.replace(/\s+/g, '').toUpperCase())} error={ncfMal ? 'Escribe B + 10 dígitos, o E + 12 si es e-CF.' : null} />
              <Campo etiqueta="ITBIS incluido" inputMode="decimal" claseEntrada="tabular-nums" placeholder="0.00" value={f.itbis} onChange={(e) => p('itbis', e.target.value.replace(/[^\d.,]/g, ''))} />
              <Seleccion etiqueta="Centro de costo" valor={String(f.centro_costo_id || '')} onCambiar={(v) => p('centro_costo_id', Number(v) || 0)}
                opciones={[{ valor: '', etiqueta: '—' }, ...r.centros.map((x) => ({ valor: String(x.id), etiqueta: x.nombre }))]} />
            </div>
            <Campo etiqueta="Nota" maxLength={250} placeholder="Opcional" value={f.descripcion} onChange={(e) => p('descripcion', e.target.value)} />
            <Interruptor etiqueta="Guardar aunque el NCF se repita" checked={dup} onChange={(e) => setDup(e.target.checked)} />
          </Apilado>
        </details>
      </Apilado>
    </Modal>
  );
}
