import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { CuentaTes, TipoCuentaTes } from '@ecovita/shared';
import { BotonIcono, Boton, Icono, confirmar, toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { ModalCuenta, ModalTransferir } from './Modales';
import './tesoreria.css';

/**
 * Finanzas › Tesorería (fin-7a) = Bancos y Caja Chica de la Contabilidad del CRM: el dinero de la clínica de un vistazo
 * (saldo en bancos y en cajas, entradas y salidas del mes), las cuentas con su saldo y su último movimiento, transferir
 * entre cuentas y la papelera. Cada tarjeta abre sus movimientos.
 */
const fd = (f: string | null) => (f ? new Date(`${f.slice(0, 10)}T12:00`).toLocaleDateString('es-DO', { day: '2-digit', month: 'short' }) : 'sin movimientos');

export default function PaginaTesoreria() {
  const { puede } = useAuth(), { datos: d, recargar } = useConsulta(api.CLAVE, api.pagina, { mantener: true });
  const [cuenta, setCuenta] = useState<(Partial<CuentaTes> & { tipo: TipoCuentaTes }) | null>(null), [trf, setTrf] = useState(false), [pap, setPap] = useState(false);
  const crear = puede('puede_crear_contabilidad'), editar = puede('puede_editar_contabilidad');
  const hacer = async (c: { tipo: TipoCuentaTes; id: number; nombre: string }, a: string) => {
    if (a === 'eliminar' && !(await confirmar({ title: `¿Enviar «${c.nombre}» a la papelera?`, confirmButtonText: 'Enviar a la papelera' })).isConfirmed) return;
    try { toast('ok', (await api.accion(c.tipo, c.id, a)).mensaje); recargar(); } catch (e) { toast('error', (e as Error).message); }
  };
  const cerrar = (ok: boolean) => { setCuenta(null); setTrf(false); if (ok) recargar(); };
  const p = d?.pulso;
  return (
    <div className="ck-page ck-apilado ts-page">
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="landmark" /></span> Tesorería</h1><p className="ck-sub">Bancos y cajas chicas: saldos, movimientos y transferencias.</p></div>
        <div className="ck-actions">
          {editar && d && d.cuentas.length > 1 && <Boton variante="ghost" icono="arrow-left-right" onClick={() => setTrf(true)}>Transferir</Boton>}
          {crear && <Boton variante="primary" icono="plus" onClick={() => setCuenta({ tipo: 'banco' })}>Nueva cuenta</Boton>}</div>
      </header>
      <section className="ck-sec ts-pulso" aria-label="De un vistazo">
        {([['landmark', 'En bancos', p?.bancos], ['coins', 'En cajas chicas', p?.cajas], ['arrow-down-to-line', 'Entró este mes', p?.entradasMes], ['arrow-up-right', 'Salió este mes', p?.salidasMes]] as const).map(([ic, t, n]) => (
          <div key={t} className="ck-card ts-kpi"><span><Icono n={ic} /></span><small>{t}</small><b>{n === undefined ? '—' : api.dinero(n)}</b></div>))}
      </section>
      {p && p.sinCuentaContable > 0 && <p className="ck-hint ts-aviso"><Icono n="triangle-alert" /> {p.sinCuentaContable} cuenta{p.sinCuentaContable === 1 ? '' : 's'} sin cuenta contable: sus movimientos no podrán tener asiento.</p>}
      {!d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div> : !d.cuentas.length
        ? <div className="ck-card ck-empty"><div className="ck-empty__ico"><Icono n="landmark" /></div><div className="ck-empty__t">Todavía no hay cuentas</div><div className="ck-empty__s">Agrega las cuentas de banco y las cajas chicas de la clínica.</div></div>
        : (['banco', 'caja'] as const).map((t) => d.cuentas.some((c) => c.tipo === t) && <section key={t} className="ck-sec" aria-label={t === 'banco' ? 'Bancos' : 'Cajas chicas'}>
          <h2 className="ts-h2"><Icono n={t === 'banco' ? 'landmark' : 'coins'} /> {t === 'banco' ? 'Bancos' : 'Cajas chicas'}</h2>
          <div className="ts-grid">{d.cuentas.filter((c) => c.tipo === t).map((c) => (
            <article key={`${t}${c.id}`} className={`ck-card ts-cta${c.estatus === 'inactivo' ? ' is-off' : ''}${c.saldo < 0 ? ' is-neg' : ''}`}>
              <Link to={`/tesoreria/${t}/${c.id}`} className="ts-cta__link" aria-label={`Ver movimientos de ${c.nombre}`} />
              <header><span className="ts-cta__ico"><Icono n={t === 'banco' ? 'landmark' : 'coins'} /></span><div><b>{t === 'banco' ? c.detalle : c.nombre}</b>
                <small>{t === 'banco' ? `${c.tipo_cuenta || 'Cuenta'} ···${c.numero.slice(-4)} · ${c.moneda}` : `Fondo ${api.dinero(c.fondo)}`}</small></div></header>
              <b className="ts-cta__saldo">{api.dinero(c.saldo)}</b>
              {t === 'caja' && c.fondo > 0 && <span className="ts-barra" aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(100, (c.saldo / c.fondo) * 100))}%` }} /></span>}
              <footer><small>{c.movimientos} movimiento{c.movimientos === 1 ? '' : 's'} · último {fd(c.ultimo)}</small>{c.estatus === 'inactivo' && <span className="ck-tag">Inactiva</span>}
                {!c.cuenta_contable_id && <span className="ck-tag ck-tag--warn">Sin cuenta contable</span>}</footer>
              {editar && <div className="ts-cta__acts">
                <BotonIcono icono="pencil" etiqueta="Editar" onClick={() => setCuenta(c)} />
                <BotonIcono icono={c.estatus === 'activo' ? 'pause' : 'play'} etiqueta={c.estatus === 'activo' ? 'Inactivar' : 'Reactivar'} onClick={() => void hacer(c, c.estatus === 'activo' ? 'inactivar' : 'reactivar')} />
                {!c.movimientos && <BotonIcono icono="trash-2" tono="danger" etiqueta="Enviar a la papelera" onClick={() => void hacer(c, 'eliminar')} />}</div>}
            </article>))}</div>
        </section>)}
      {d && d.papelera.length > 0 && <section className="ck-sec"><Boton variante="ghost" tamano="sm" icono="trash-2" onClick={() => setPap(!pap)}>Papelera ({d.papelera.length})</Boton>
        {pap && <ul className="ts-pap">{d.papelera.map((x) => <li key={`${x.tipo}${x.id}`}><span><b>{x.nombre}</b><small>{x.detalle}</small></span>
          {editar && <Boton variante="ghost" tamano="sm" icono="undo-2" onClick={() => void hacer(x, 'restaurar')}>Restaurar</Boton>}</li>)}</ul>}</section>}
      {cuenta && <ModalCuenta inicial={cuenta} onCerrar={cerrar} />}
      {trf && d && <ModalTransferir cuentas={d.cuentas} onCerrar={cerrar} />}
    </div>
  );
}
