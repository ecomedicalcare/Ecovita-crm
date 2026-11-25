import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Boton, Icono } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { ModalExtracto } from './ModalExtracto';
import './conciliacion.css';

/**
 * Tesorería › Conciliación (fin-7d1): 1) con el banco — importar el extracto de cada cuenta y conciliarlo (pantalla de
 * trabajo aparte); 2) con la contabilidad — el saldo de cada caja/banco al corte contra su cuenta en el mayor, con los
 * motivos de cualquier diferencia (como la conciliación del CRM).
 */
const hoy = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
const fd = (f: string) => new Date(`${f}T12:00`).toLocaleDateString('es-DO', { day: '2-digit', month: 'short', year: 'numeric' });

export function Conciliacion() {
  const { puede } = useAuth(), editar = puede('puede_editar_contabilidad'), ir = useNavigate();
  const [hasta, setHasta] = useState(hoy()), [importar, setImportar] = useState<number | null>(null);
  const { datos: d, error } = useConsulta(`/api/tesoreria/conc_contable?hasta=${hasta}`, () => api.concContable(hasta), { mantener: true });
  const bancos = d?.items.filter((x) => x.tipo === 'banco') ?? [];
  return (
    <div className="ck-apilado">
      <section className="ck-card cc-sec" aria-labelledby="cc-banco">
        <h2 className="ts-h2" id="cc-banco"><Icono n="landmark" /> Con el banco</h2>
        <p className="ck-hint">Exporta el extracto de tu banca en línea (CSV) e impórtalo: lo que coincide en monto y fecha se empareja solo; lo demás lo resuelves línea por línea.</p>
        {!d ? <div className="eco-esqueleto"><i /></div> : !bancos.length ? <p className="ck-hint">No hay cuentas de banco: créalas en la pestaña Cuentas.</p>
          : <ul className="cc-bancos">{bancos.map((b) => (
            <li key={b.id}><span className="cc-bancos__ico"><Icono n="landmark" /></span>
              <span className="cc-bancos__t"><b>{b.nombre}</b><small>{b.ultima ? `Conciliado hasta el ${fd(b.ultima)}` : 'Nunca conciliado'} · saldo {api.dinero(b.saldo)}</small></span>
              <span className="cc-bancos__acc"><Boton variante="ghost" tamano="sm" icono="history" onClick={() => ir(`/tesoreria/conciliacion?banco=${b.id}`)}>Historial</Boton>
                {editar && <Boton variante="primary" tamano="sm" icono="upload" onClick={() => setImportar(b.id)}>Importar extracto</Boton>}</span></li>))}</ul>}
      </section>
      <section className="ck-card cc-sec" aria-labelledby="cc-cont">
        <div className="cc-cab"><h2 className="ts-h2" id="cc-cont"><Icono n="scale" /> Con la contabilidad</h2>
          <label className="ck-field cc-fecha"><span className="ck-lbl">Al</span><input className="ck-input" type="date" max={hoy()} value={hasta} onChange={(e) => e.target.value && setHasta(e.target.value)} /></label></div>
        <p className="ck-hint">El saldo de cada caja y banco contra el de su cuenta en el libro mayor. Si no coinciden, aquí ves por qué.</p>
        {error && !d ? <p className="vt-mal">{String(error)}</p> : !d ? <div className="eco-esqueleto"><i /><i /></div> : !d.items.length ? <p className="ck-hint">No hay cajas ni bancos.</p>
          : <div className="ck-filas-cont"><div className="ck-filas is-sinchk cc-filas" role="table" aria-label="Conciliación contable">
            <div className="ck-fila is-cab" role="row"><span>Cuenta</span><span>Saldo en Tesorería</span><span>Saldo contable</span><span>Diferencia</span><span>Por qué</span></div>
            {d.items.map((x) => { const ok = x.diferencia !== null && Math.abs(x.diferencia) < 0.005; return (
              <div key={`${x.tipo}${x.id}`} role="row" className="ck-fila is-click" onClick={() => ir(`/tesoreria/${x.tipo}/${x.id}`)}>
                <div className="ck-fila__main ck-rec"><span className="ck-rec__ico"><Icono n={x.tipo === 'banco' ? 'landmark' : 'coins'} /></span><div className="ck-rec__t"><b className="ck-rec__name">{x.nombre}</b>
                  <span className="ck-rec__sub"><small>{x.cuenta || 'Sin cuenta contable'}</small></span></div></div>
                <div className="ck-fila__t"><span className="ck-fila__lbl">Tesorería</span><b className="vt-num">{api.dinero(x.saldo)}</b></div>
                <div className="ck-fila__t"><span className="ck-fila__lbl">Contable</span><b className="vt-num">{x.contable === null ? '—' : api.dinero(x.contable)}</b></div>
                <div className="ck-fila__t"><span className="ck-fila__lbl">Diferencia</span>{x.diferencia === null ? <span className="ck-tag ck-tag--warn">Sin cuenta</span>
                  : <span className={`ck-tag ck-tag--${ok ? 'ok' : 'danger'}`}><Icono n={ok ? 'check' : 'triangle-alert'} /> {ok ? 'Cuadra' : api.dinero(x.diferencia)}</span>}</div>
                <div className="ck-fila__t cc-motivos"><span className="ck-fila__lbl">Por qué</span>{ok || x.diferencia === null ? <small>{x.diferencia === null ? 'Asígnale una cuenta contable.' : '—'}</small> : <>
                  {x.sin_asiento > 0 && <small>{x.sin_asiento} movimiento(s) a mano sin asiento ({api.dinero(x.sin_asiento_monto)}): contabilízalos.</small>}
                  {x.compartida > 0 && <small>La cuenta la comparte con {x.compartida} caja(s)/banco(s) más.</small>}
                  {x.asientos_sin_mov > 0 && <small>{x.asientos_sin_mov} asiento(s) tocan la cuenta sin movimiento aquí ({api.dinero(x.asientos_sin_mov_monto)}).</small>}
                  {Math.abs(x.diferencia - x.sin_asiento_monto + x.asientos_sin_mov_monto) >= 0.005 && <small>{api.dinero(x.diferencia - x.sin_asiento_monto + x.asientos_sin_mov_monto)} sin explicar: revisa el saldo inicial de la cuenta contable o de la caja/banco.</small>}</>}</div>
              </div>); })}
          </div></div>}
      </section>
      {importar !== null && <ModalExtracto bancos={bancos.map((b) => ({ id: b.id, nombre: b.nombre }))} banco={importar} onCerrar={(id) => { setImportar(null); if (id) ir(`/tesoreria/conciliacion/${id}`); }} />}
    </div>
  );
}
