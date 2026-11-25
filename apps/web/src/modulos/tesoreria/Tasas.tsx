import { useState } from 'react';
import type { MonedaExt } from '@ecovita/shared';
import { Alternar, Boton, BotonIcono, Icono, confirmar, toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/**
 * Tesorería › Tasas de cambio (fin-7d2): la vigente del dólar y del euro (compra y venta, con cuánto cambió y de cuándo
 * es), registrar la del día (si ya existe, se actualiza) y el historial. Ventas usa la de venta vigente en la fecha de la
 * factura y la guarda en el documento.
 */
const hoy = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
const fd = (f: string) => new Date(`${f}T12:00`).toLocaleDateString('es-DO', { day: '2-digit', month: 'short', year: 'numeric' });
const t4 = (n: number) => n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
const FUENTE: Record<string, string> = { manual: 'Manual', bcrd: 'Banco Central', banco: 'Banco de la clínica' };

export function Tasas() {
  const { puede } = useAuth(), editar = puede('puede_editar_contabilidad');
  const { datos: d, error, recargar } = useConsulta('/api/tesoreria/tasas', api.tasas, { mantener: true });
  const [f, setF] = useState({ fecha: hoy(), moneda: 'USD' as MonedaExt, compra: '', venta: '', fuente: 'bcrd' }), [oc, setOc] = useState(false);
  const guardar = async () => {
    setOc(true);
    try { toast('ok', (await api.guardarTasa({ ...f, compra: Number(f.compra.replace(/,/g, '')), venta: Number(f.venta.replace(/,/g, '')) })).mensaje); setF({ ...f, compra: '', venta: '' }); await recargar(); }
    catch (e) { toast('error', (e as Error).message); } finally { setOc(false); }
  };
  const quitar = async (id: number, t: string) => {
    if (!(await confirmar({ title: `¿Quitar la tasa ${t}?`, text: 'Los documentos ya guardados conservan su tasa.', icon: 'warning', confirmButtonText: 'Quitar' })).isConfirmed) return;
    try { toast('ok', (await api.borrarTasa(id)).mensaje); await recargar(); } catch (e) { toast('error', (e as Error).message); }
  };
  if (error && !d) return <div className="ck-card ck-empty ck-empty--err"><div className="ck-empty__t">No se pudo cargar</div><div className="ck-empty__s">{String(error)}</div></div>;
  return (
    <div className="ck-apilado">
      <section className="ck-sec tc-hoy" aria-label="Tasas vigentes">
        {(['USD', 'EUR'] as MonedaExt[]).map((m) => { const a = d?.actual[m], dif = a && a.anterior ? a.venta - a.anterior : 0; return (
          <div key={m} className="ck-card tc-card"><span className="tc-card__mon">{m === 'USD' ? 'US$' : '€'}</span>
            <div className="tc-card__t"><small>{m === 'USD' ? 'Dólar estadounidense' : 'Euro'}</small>
              {a ? <><b>RD$ {t4(a.venta)} <em>venta</em></b><span>Compra RD$ {t4(a.compra)} · {a.dias === 0 ? 'de hoy' : `del ${fd(a.fecha)}`}{dif ? <i className={dif > 0 ? 'ts-sale' : 'ts-entra'}> {dif > 0 ? '▲' : '▼'} {t4(Math.abs(dif))}</i> : null}</span>
                {a.dias > 0 && <span className="tc-vieja"><Icono n="triangle-alert" /> No hay tasa de hoy: se usa la del {fd(a.fecha)}.</span>}</>
                : <><b>Sin tasa</b><span>Regístrala para facturar en {m}.</span></>}</div></div>); })}
      </section>
      {editar && <section className="ck-card tc-form" aria-label="Registrar tasa">
        <h2 className="ts-h2"><Icono n="plus" /> Registrar la tasa del día</h2>
        <div className="tc-form__g">
          <div className="ck-field"><span className="ck-lbl">Moneda</span><Alternar etiqueta="Moneda" valor={f.moneda} onCambiar={(v) => setF({ ...f, moneda: v as MonedaExt })} opciones={[{ valor: 'USD', etiqueta: 'Dólar' }, { valor: 'EUR', etiqueta: 'Euro' }]} /></div>
          <label className="ck-field"><span className="ck-lbl">Fecha</span><input className="ck-input" type="date" max={hoy()} value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} /></label>
          <label className="ck-field"><span className="ck-lbl">Compra (RD$)</span><input className="ck-input vt-num" inputMode="decimal" placeholder="0.0000" value={f.compra} onChange={(e) => setF({ ...f, compra: e.target.value.replace(/[^\d.,]/g, '') })} /></label>
          <label className="ck-field"><span className="ck-lbl">Venta (RD$)</span><input className="ck-input vt-num" inputMode="decimal" placeholder="0.0000" value={f.venta} onChange={(e) => setF({ ...f, venta: e.target.value.replace(/[^\d.,]/g, '') })} /></label>
          <label className="ck-field"><span className="ck-lbl">Fuente</span><select className="ck-select" value={f.fuente} onChange={(e) => setF({ ...f, fuente: e.target.value })}>
            {Object.entries(FUENTE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <Boton variante="primary" icono="check" ocupado={oc} disabled={oc || !f.compra || !f.venta} onClick={() => void guardar()}>Guardar</Boton>
        </div>
        <p className="ck-hint">La tasa de referencia del día la publica el Banco Central (bancentral.gov.do). Si ya hay una para esa fecha y moneda, se reemplaza.</p>
      </section>}
      <section className="ck-card ck-lista" aria-label="Historial">
        {!d ? <div className="eco-esqueleto"><i /><i /></div> : !d.historial.length ? <div className="ck-empty"><div className="ck-empty__ico"><Icono n="trending-up" /></div><div className="ck-empty__t">Todavía no hay tasas</div></div>
          : <div className="ck-filas-cont"><div className="ck-filas is-sinchk tc-filas" role="table" aria-label="Historial de tasas">
            <div className="ck-fila is-cab" role="row"><span>Fecha</span><span>Moneda</span><span>Compra</span><span>Venta</span><span>Fuente</span><span className="ck-fila__acts">Acciones</span></div>
            {d.historial.map((t) => <div key={t.id} className="ck-fila" role="row">
              <div className="ck-fila__main ck-rec"><span className="ck-rec__ico"><Icono n="trending-up" /></span><div className="ck-rec__t"><b className="ck-rec__name">{fd(t.fecha)}</b></div></div>
              <div className="ck-fila__t"><span className="ck-fila__lbl">Moneda</span><span className="ck-tag ck-tag--info">{t.moneda}</span></div>
              <div className="ck-fila__t"><span className="ck-fila__lbl">Compra</span><span className="vt-num">{t4(t.compra)}</span></div>
              <div className="ck-fila__t"><span className="ck-fila__lbl">Venta</span><b className="vt-num">{t4(t.venta)}</b></div>
              <div className="ck-fila__t"><span className="ck-fila__lbl">Fuente</span><span>{FUENTE[t.fuente] ?? t.fuente}</span>{t.por && <small>{t.por}</small>}</div>
              <div className="ck-fila__acts">{editar && <BotonIcono icono="trash-2" tono="danger" etiqueta="Quitar" onClick={() => void quitar(t.id, `del ${t.moneda} del ${fd(t.fecha)}`)} />}</div>
            </div>)}
          </div></div>}
      </section>
    </div>
  );
}
