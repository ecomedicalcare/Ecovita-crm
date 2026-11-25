import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { Icono, confeti, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { hayDictado } from './captura';
import { CapaEscaneo, ModalTexto, ModalVoz } from './Capturas';
import { HojaGasto } from './HojaGasto';
import { Reglas } from './Reglas';
import { useFlujo } from './useFlujo';
import './gastoexpress.css';

/**
 * Gasto Express (fin-7b2, gasto-express.php del CRM): lo gastado este mes contra el anterior, tres formas de registrar un
 * gasto (foto del comprobante o PDF, dictar, escribir), los últimos gastos, este mes por concepto y las reglas. La foto se
 * guarda privada y sin GPS; el gasto pagado descuenta su caja o banco y hace su asiento como en Tesorería.
 */
const fd = (f: string) => new Date(`${f}T12:00`).toLocaleDateString('es-DO', { day: '2-digit', month: 'short' });
const VIA: Record<string, [string, string]> = { foto: ['camera', 'Foto'], voz: ['mic', 'Dictado'], texto: ['keyboard', 'Escrito'], ecognia: ['receipt', 'Tesorería'], manual: ['receipt', 'Manual'] };

export default function PaginaGastoExpress() {
  const { datos: r, error, recargar } = useConsulta(api.CLAVE, api.resumen, { mantener: true });
  const camara = useRef<HTMLInputElement>(null), galeria = useRef<HTMLInputElement>(null);
  const fl = useFlujo((numero, mensaje) => { toast('ok', `${numero}: ${mensaje}`); confeti(); void recargar(); });
  const elegir = (e: React.ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void fl.foto(f); };
  const dif = r && r.mes.ant > 0 ? Math.round(((r.mes.t - r.mes.ant) / r.mes.ant) * 100) : null;
  const maxBar = Math.max(1, ...(r?.por_concepto.map((x) => x.t) ?? [1]));
  const ia = r ? (r.ia_foto || r.ia_texto ? `IA: ${r.ia_foto === 'gemini' || r.ia_texto === 'gemini' ? 'Gemini' : 'Claude'} · ${Math.max(0, r.tope - r.usadas_hoy)} lecturas hoy` : 'Sin IA: se lee en tu teléfono') : '';
  const { capa } = fl;
  return (
    <div className="ck-page gx-page ck-apilado">
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="zap" /></span> Gasto Express</h1>
          <p className="ck-sub">Registra un gasto con una foto, tu voz o una línea, y se clasifica solo.</p></div>
        <div className="ck-actions"><Link className="ck-btn ck-btn--ghost" to="/tesoreria?tab=gastos"><Icono n="list" /> Todos los gastos</Link></div>
      </header>
      {error && !r ? <div className="ck-card ck-empty ck-empty--err"><div className="ck-empty__ico"><Icono n="circle-x" /></div><div className="ck-empty__t">No se pudo cargar</div><div className="ck-empty__s">{String(error)}</div></div> : <>
        <section className="ck-card gx-hero" aria-label="Gastado este mes">
          <small>Gastado este mes</small>
          <b className="gx-hero__total">{r ? api.dinero(r.mes.t) : '—'}</b>
          <div className="gx-hero__meta">
            {dif !== null && <span className={`ck-tag ck-tag--${dif > 0 ? 'warn' : 'ok'}`}><Icono n={dif > 0 ? 'trending-up' : 'trending-down'} /> {dif > 0 ? '+' : ''}{dif}% que a esta altura del mes pasado</span>}
            {r && <span className="ck-tag">{r.mes.n} gasto{r.mes.n === 1 ? '' : 's'}</span>}
            {ia && <span className="ck-tag"><Icono n="sparkles" /> {ia}</span>}
          </div>
          {r && !r.diario_listo && <p className="gx-aviso"><Icono n="triangle-alert" /><span>Falta elegir el diario de gastos en Configuraciones › Contabilidad: los gastos se guardan, pero sin asiento.</span></p>}
        </section>
        {r?.puede_crear && <section className="gx-captura" aria-label="Registrar un gasto">
          <button type="button" className="ck-card gx-cta gx-cta--foto" onClick={() => camara.current?.click()}>
            <span className="gx-cta__ico"><Icono n="camera" /></span><span className="gx-cta__txt"><b>Foto del comprobante</b><small>Factura, recibo o voucher · también PDF</small></span></button>
          <button type="button" className="ck-card gx-cta" onClick={() => fl.setCapa(hayDictado() ? 'voz' : 'texto')}>
            <span className="gx-cta__ico"><Icono n="mic" /></span><span className="gx-cta__txt"><b>Dictar</b><small>«Gasté 1,500 en gasolina»</small></span></button>
          <button type="button" className="ck-card gx-cta" onClick={() => fl.setCapa('texto')}>
            <span className="gx-cta__ico"><Icono n="keyboard" /></span><span className="gx-cta__txt"><b>Escribir</b><small>Una línea basta</small></span></button>
          <p className="ck-hint gx-nota"><Icono n="shield-check" /> La foto se guarda sin la ubicación GPS y solo la ve quien tiene permiso.
            <button type="button" className="gx-enlace" onClick={() => galeria.current?.click()}>Elegir de la galería</button> · <button type="button" className="gx-enlace" onClick={fl.manual}>Llenar a mano</button></p>
          <input ref={camara} type="file" accept="image/*,application/pdf" capture="environment" hidden onChange={elegir} />
          <input ref={galeria} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" hidden onChange={elegir} />
        </section>}
        <div className="gx-grid">
          <section className="ck-card gx-card" aria-labelledby="gx-ult-t">
            <h2 className="gx-h2" id="gx-ult-t"><Icono n="history" /> Últimos gastos</h2>
            {!r ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div> : !r.ultimos.length ? <p className="ck-hint gx-vacio">Aún no hay gastos. Toma la foto del primero.</p>
              : <ul className="gx-lista">{r.ultimos.map((g) => { const [ic, t] = VIA[g.via] ?? VIA.manual!; return (
                <li key={g.id}><span className="gx-lista__ico" title={t}><Icono n={ic} /></span>
                  <span className="gx-lista__t"><b>{g.proveedor || g.concepto || 'Gasto'}</b><small>{g.numero} · {fd(g.fecha)}{g.concepto && g.proveedor ? ` · ${g.concepto}` : ''}</small></span>
                  <span className="gx-lista__m"><b>{api.dinero(g.total)}</b><small className={g.estado === 'pendiente' ? 'gx-pend' : ''}>{g.estado === 'pagado' ? (g.contab ? 'Pagado · contabilizado' : 'Pagado') : g.estado === 'anulado' ? 'Anulado' : 'Por pagar'}</small></span>
                  {g.foto && <button type="button" className="ck-iconbtn" aria-label={`Ver el comprobante de ${g.numero}`} title="Ver comprobante" onClick={() => void api.verComprobante(g.id).catch((e: Error) => toast('warn', e.message))}><Icono n="image" /></button>}
                </li>); })}</ul>}
          </section>
          <section className="ck-card gx-card" aria-labelledby="gx-con-t">
            <h2 className="gx-h2" id="gx-con-t"><Icono n="chart-bar" /> Este mes por concepto</h2>
            {!r ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div> : !r.por_concepto.length ? <p className="ck-hint gx-vacio">Sin gastos este mes.</p>
              : <ul className="gx-barras">{r.por_concepto.map((x) => <li key={x.k}><span>{x.k}</span><b>{api.dinero(x.t)}</b><i aria-hidden="true"><em style={{ width: `${Math.max(3, (x.t / maxBar) * 100)}%` }} /></i></li>)}</ul>}
          </section>
          {r && <Reglas conceptos={r.conceptos} puede={r.puede_reglas} />}
        </div>
      </>}
      {capa === 'voz' && <ModalVoz onCerrar={() => fl.cerrar()} onListo={(t) => void fl.texto(t, 'voz')} />}
      {capa === 'texto' && <ModalTexto onCerrar={() => fl.cerrar()} onListo={(t) => void fl.texto(t, 'texto')} />}
      {capa && typeof capa === 'object' && 'escaneo' in capa && <CapaEscaneo paso={capa.escaneo} miniatura={fl.mini} pdf={fl.pdf} avance={fl.avance} onCancelar={() => fl.cerrar()} />}
      {capa && typeof capa === 'object' && 'hoja' in capa && r && <HojaGasto r={r} lectura={capa.hoja} via={capa.via} miniatura={fl.mini} onCerrar={fl.terminar}
        onOtraFoto={capa.via === 'foto' ? () => { fl.cerrar(); camara.current?.click(); } : undefined} />}
    </div>
  );
}
