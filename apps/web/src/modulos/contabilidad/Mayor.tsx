import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { CuentaCtb } from '@ecovita/shared';
import { Autocompletar, Boton, Icono, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/**
 * Contabilidad › Mayor (fin-8a; reporte_mayor del CRM): eliges una cuenta (o un grupo, que suma sus subcuentas) y el rango;
 * saldo inicial, cada movimiento con su saldo corrido según la naturaleza, totales y saldo final; cada línea abre su
 * asiento. CSV a la bitácora. URL: ?cuenta ?desde ?hasta.
 */
export function Mayor() {
  const [sp, setSp] = useSearchParams(), ir = useNavigate(), cuenta = Number(sp.get('cuenta')) || 0;
  const hasta = sp.get('hasta') ?? api.hoy(), desde = sp.get('desde') ?? `${hasta.slice(0, 7)}-01`;
  const cuentas = useConsulta('/api/contabilidad/cuentas', api.cuentas).datos?.items ?? [];
  const [txt, setTxt] = useState(''), [oc, setOc] = useState(false);
  const k = api.claveMayor(cuenta, desde, hasta), { datos: m, error } = useConsulta(k, () => api.mayor(k), { mantener: true, activa: cuenta > 0 });
  const poner = (c: Record<string, string | number>) => { const n = new URLSearchParams(sp); n.set('tab', 'mayor'); for (const [a, v] of Object.entries(c)) n.set(a, String(v)); setSp(n, { replace: true }); };
  const csv = async () => { setOc(true); try { await api.bajarMayor(cuenta, desde, hasta); } catch (e) { toast('error', (e as Error).message); } finally { setOc(false); } };
  const elegida = cuentas.find((c) => c.id === cuenta);
  return (
    <div className="ck-apilado">
      <section className="ck-sec ctb-filtros" aria-label="Cuenta y fechas">
        <label className="ck-field ctb-buscacta"><span className="ck-lbl">Cuenta</span>
          <Autocompletar<CuentaCtb> texto={txt || (elegida ? `${elegida.codigo} — ${elegida.nombre}` : '')} onTexto={setTxt} minimo={1} placeholder="Código o nombre de la cuenta" aria-label="Cuenta"
            buscar={async (q) => cuentas.filter((c) => `${c.codigo} ${c.nombre}`.toLowerCase().includes(q.toLowerCase())).slice(0, 12)}
            pintar={(c) => <span className="cp-ac"><b>{c.codigo} — {c.nombre}</b><small>{c.movimiento ? c.tipo : `grupo · ${c.tipo}`}</small></span>} elegir={(c) => { setTxt(''); poner({ cuenta: c.id }); }} /></label>
        <label className="ck-field"><span className="ck-lbl">Desde</span><input className="ck-input" type="date" max={hasta} value={desde} onChange={(e) => e.target.value && poner({ desde: e.target.value })} /></label>
        <label className="ck-field"><span className="ck-lbl">Hasta</span><input className="ck-input" type="date" min={desde} value={hasta} onChange={(e) => e.target.value && poner({ hasta: e.target.value })} /></label>
        <Boton variante="ghost" icono="download" ocupado={oc} disabled={!m} onClick={() => void csv()}>CSV</Boton>
      </section>
      {!cuenta ? <div className="ck-card ck-empty"><div className="ck-empty__ico"><Icono n="library" /></div><div className="ck-empty__t">Elige una cuenta</div>
        <div className="ck-empty__s">Verás todos sus movimientos con el saldo día por día. Un grupo (p. ej. «Bancos») suma todas sus subcuentas.</div></div>
        : error && !m ? <div className="ck-card ck-empty ck-empty--err"><div className="ck-empty__t">No se pudo cargar</div><div className="ck-empty__s">{String(error)}</div></div>
          : !m ? <div className="eco-esqueleto"><i /><i /></div> : <>
            <section className="ck-sec ts-pulso" aria-label="Saldos">
              {([['flag', 'Saldo inicial', m.inicial], ['plus', 'Debe', m.debe], ['minus', 'Haber', m.haber], ['sigma', 'Saldo final', m.final]] as const).map(([ic, t, v]) => (
                <div key={t} className="ck-card ts-kpi"><span><Icono n={ic} /></span><small>{t}</small><b className={v < 0 ? 'ts-sale' : ''}>{api.dinero(v)}</b></div>))}
            </section>
            <section className="ck-card ck-lista" aria-label={`Mayor de ${m.cuenta.nombre}`}>
              {!m.movs.length ? <div className="ck-empty"><div className="ck-empty__t">Sin movimientos en estas fechas</div><div className="ck-empty__s">Saldo de {api.dinero(m.final)} al {api.fd(m.hasta)}.</div></div>
                : <div className="ck-filas-cont"><div className="ck-filas is-sinchk ctb-mayor" role="table" aria-label="Movimientos">
                  <div className="ck-fila is-cab" role="row"><span>Fecha</span><span>Asiento</span><span>Debe</span><span>Haber</span><span>Saldo</span></div>
                  {m.movs.map((x, i) => <div key={`${x.asiento_id}-${i}`} role="row" className="ck-fila is-click" onClick={() => ir(`/contabilidad?tab=asientos&ver=${x.asiento_id}`)}>
                    <div className="ck-fila__t"><b>{api.fd(x.fecha)}</b></div>
                    <div className="ck-fila__t ctb-desc"><span className="ck-fila__lbl">Asiento</span><b>{x.numero}</b><small>{x.descripcion}</small></div>
                    <div className="ck-fila__t"><span className="ck-fila__lbl">Debe</span><span className="vt-num">{x.debe ? api.dinero(x.debe) : '—'}</span></div>
                    <div className="ck-fila__t"><span className="ck-fila__lbl">Haber</span><span className="vt-num">{x.haber ? api.dinero(x.haber) : '—'}</span></div>
                    <div className="ck-fila__t"><span className="ck-fila__lbl">Saldo</span><b className={`vt-num${x.saldo < 0 ? ' ts-sale' : ''}`}>{api.dinero(x.saldo)}</b></div>
                  </div>)}
                </div></div>}
            </section>
          </>}
    </div>
  );
}
