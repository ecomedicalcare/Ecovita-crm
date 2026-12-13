import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { MOV_BANCO, MOV_CAJA, type TipoCuentaTes } from '@ecovita/shared';
import { AccionesCabecera, Boton, Icono, Paginacion } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { ModalContabilizar, ModalMov, ModalTransferir } from './Modales';
import './tesoreria.css';

/**
 * Movimientos de una cuenta de Tesorería (fin-7a): saldo, registrar movimiento, transferir y la lista con su saldo
 * corrido, el asiento de cada uno (o «Contabilizar» si es manual y no lo tiene) y quién lo registró.
 */
const fd = (f: string) => new Date(`${f}T12:00`).toLocaleDateString('es-DO', { day: '2-digit', month: 'short', year: 'numeric' });
const NOMBRE = Object.fromEntries([...MOV_CAJA, ...MOV_BANCO].map(([k, l]) => [k, l]));

export default function PaginaCuenta() {
  const { tipo: t0, id: i0 } = useParams(), tipo: TipoCuentaTes = t0 === 'banco' ? 'banco' : 'caja', id = Number(i0) || 0;
  const [sp, setSp] = useSearchParams(), page = Number(sp.get('p')) || 1, { puede } = useAuth(), editar = puede('puede_editar_contabilidad');
  const k = api.claveMovs(tipo, id, page), { datos: d, error, recargar } = useConsulta(k, () => api.movs(k), { mantener: true });
  const todas = useConsulta(api.CLAVE, api.pagina, { activa: editar }).datos?.cuentas ?? [];
  const [modal, setModal] = useState<'' | 'mov' | 'trf'>(''), [cont, setCont] = useState(0);
  const cerrar = (ok: boolean) => { setModal(''); setCont(0); if (ok) recargar(); };
  const c = d?.cuenta;
  return (
    <div className="ck-page ck-apilado ts-page">
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n={tipo === 'banco' ? 'landmark' : 'coins'} /></span> {c?.nombre ?? 'Cuenta'}</h1>
          <p className="ck-sub">{c ? `${tipo === 'banco' ? `${c.detalle} · ${c.tipo_cuenta} · ${c.numero}` : `Caja chica · fondo ${api.dinero(c.fondo)}`}${c.cuenta_contable ? ` · ${c.cuenta_contable}` : ' · sin cuenta contable'}` : ''}</p></div>
        <AccionesCabecera celular={[{ ico: 'arrow-left', txt: 'Tesorería', href: '/tesoreria' },
          editar && c?.estatus === 'activo' && { ico: 'arrow-left-right', txt: 'Transferir', fn: () => setModal('trf') }]}><Link className="ck-btn ck-btn--ghost" to="/tesoreria"><Icono n="arrow-left" /> Tesorería</Link>
          {editar && c?.estatus === 'activo' && <><Boton variante="ghost" icono="arrow-left-right" onClick={() => setModal('trf')}>Transferir</Boton>
            <Boton variante="primary" icono="plus" onClick={() => setModal('mov')}>Movimiento</Boton></>}</AccionesCabecera>
      </header>
      {c && <section className="ck-sec ts-pulso ts-pulso--2"><div className={`ck-card ts-kpi${c.saldo < 0 ? ' is-neg' : ''}`}><span><Icono n="wallet" /></span><small>Saldo actual</small><b>{api.dinero(c.saldo)}</b></div>
        <div className="ck-card ts-kpi"><span><Icono n="list" /></span><small>Movimientos</small><b>{c.movimientos}</b></div></section>}
      <section className="ck-card ck-lista" aria-busy={!d}>
        {error && !d ? <div className="ck-empty ck-empty--err"><div className="ck-empty__t">{String(error)}</div></div> : !d ? <div className="eco-esqueleto"><i /><i /></div>
          : !d.items.length ? <div className="ck-empty"><div className="ck-empty__ico"><Icono n="arrow-left-right" /></div><div className="ck-empty__t">Sin movimientos</div><div className="ck-empty__s">Registra el primero con «Movimiento».</div></div>
            : <div className="ck-filas-cont"><div className="ck-filas is-sinchk ts-filas" role="table" aria-label="Movimientos">
              <div className="ck-fila is-cab" role="row"><span>Fecha</span><span>Movimiento</span><span>Monto</span><span>Saldo</span><span>Asiento</span><span className="ck-fila__acts">Acciones</span></div>
              {d.items.map((m) => <div key={m.id} className="ck-fila" role="row">
                <div className="ck-fila__t"><b>{fd(m.fecha)}</b><small>{m.por}</small></div>
                <div className="ck-fila__t"><span className="ck-fila__lbl">Movimiento</span><b>{NOMBRE[m.tipo] ?? m.tipo}</b><small>{[m.descripcion, m.referencia, m.concepto].filter(Boolean).join(' · ') || '—'}</small></div>
                <div className="ck-fila__t"><span className="ck-fila__lbl">Monto</span><b className={`vt-num ${m.signo < 0 ? 'ts-sale' : 'ts-entra'}`}>{m.signo < 0 ? '−' : '+'}{api.dinero(m.monto)}</b></div>
                <div className="ck-fila__t"><span className="ck-fila__lbl">Saldo</span><b className="vt-num">{api.dinero(m.saldo)}</b></div>
                <div className="ck-fila__t"><span className="ck-fila__lbl">Asiento</span>{m.asiento ? <span className="ck-code">{m.asiento}</span> : <small>{m.auto ? 'Del sistema' : 'Sin asiento'}</small>}</div>
                <div className="ck-fila__acts">{editar && !m.asiento_id && !m.auto && <Boton variante="ghost" tamano="sm" icono="book-open" onClick={() => setCont(m.id)}>Contabilizar</Boton>}</div>
              </div>)}
            </div></div>}
        {d && d.total > 30 && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={(d.page - 1) * 30 + 1} hasta={(d.page - 1) * 30 + d.items.length} onIr={(p) => setSp(p > 1 ? { p: String(p) } : {})} />}
      </section>
      {modal === 'mov' && c && <ModalMov c={c} onCerrar={cerrar} />}
      {modal === 'trf' && c && <ModalTransferir cuentas={todas} desde={c} onCerrar={cerrar} />}
      {cont > 0 && <ModalContabilizar tipo={tipo} movId={cont} onCerrar={cerrar} />}
    </div>
  );
}
