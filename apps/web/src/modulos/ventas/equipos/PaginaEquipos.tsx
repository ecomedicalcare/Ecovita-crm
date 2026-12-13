import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AccionesCabecera, Boton, confirmar, EstadoCarga, Icono, PestanasGoo, toast } from '@/kit';
import { api } from '@/lib/api';
import { invalidar, useConsulta } from '@/lib/consulta';
import { dinero } from '../api';
import '../ventas.css';

/**
 * Ventas › Equipos sin conexión (pos-4, docs/plan-pos.md §3). Muestra:
 * - los equipos del POS que cobran sin internet: estado, última conexión, facturas disponibles y ventas por subir;
 * - lo que van subiendo, en vivo;
 * - lo que la API rechazó («Por revisar»), que sigue guardado en el equipo y se reintenta solo.
 * Revocar un equipo pide «Anular facturas».
 */
interface Equipo { id: number; nombre: string; estado: string; ultima_conexion: string | null; disponibles: number; pendientes?: number }
interface Subida { id: number; numero: string; ncf: string; total: number; estado: string; emitida_en: string; subida_en: string; equipo: string; cajero: string; cita_id: number | null }
interface Revisar { uuid: string; numero: string; total: number; motivo: string; intentos: number; actualizado_en: string; equipo: string }
interface Monitor { equipos: Equipo[]; subidas: Subida[]; revisar: Revisar[]; puede_revocar: boolean }
const CLAVE = '/api/ventas/pos_monitor';
const fh = (f: string | null) => (f ? new Date(f).toLocaleString('es-DO', { dateStyle: 'short', timeStyle: 'short' }) : '—');

export default function PaginaEquipos() {
  const c = useConsulta(CLAVE, () => api<Monitor>(CLAVE, { cache: 'no-store' }), { mantener: true, cadaMs: 10_000 });
  const [tab, setTab] = useState('subidas'), d = c.datos;
  const revocar = async (e: Equipo) => {
    if (!(await confirmar({ title: `¿Revocar «${e.nombre}»?`, text: 'Ya no podrá cobrar sin conexión ni subir ventas con sus números. Lo que tenga sin subir habrá que revisarlo.', confirmButtonText: 'Revocar', icon: 'warning' })).isConfirmed) return;
    try { toast('ok', (await api<{ mensaje: string }>('/api/ventas/pos_equipo_revocar', { method: 'POST', body: JSON.stringify({ id: e.id }) })).mensaje); invalidar(CLAVE); c.recargar(); }
    catch (x) { toast('error', (x as Error).message); }
  };
  return (
    <div className="ck-page vt-page ck-apilado">
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="cloud-off" /></span> Equipos sin conexión</h1>
          <p className="ck-sub">Los equipos del punto de venta que cobran sin internet y lo que van subiendo. Se actualiza solo.</p></div>
        <AccionesCabecera celular={[{ ico: 'arrow-left', txt: 'Ventas', href: '/ventas' }]}><Link className="ck-btn ck-btn--ghost" to="/ventas"><Icono n="arrow-left" /> Ventas</Link>
          <Link className="ck-btn ck-btn--primary" to="/pos"><Icono n="shopping-cart" /> Abrir el POS</Link></AccionesCabecera>
      </header>
      <EstadoCarga q={c}>{d && <>
        <PestanasGoo activa={tab} onCambiar={setTab} etiqueta="Secciones" pestanas={[
          { valor: 'subidas', etiqueta: 'Subidas', icono: 'cloud-upload', contador: d.subidas.length },
          { valor: 'revisar', etiqueta: 'Por revisar', icono: 'triangle-alert', contador: d.revisar.length, ...(d.revisar.length ? { aviso: 'danger' as const } : {}) },
          ...(d.puede_revocar ? [{ valor: 'equipos', etiqueta: 'Equipos', icono: 'monitor-smartphone', contador: d.equipos.filter((e) => e.estado === 'activo').length }] : [])]} />
        {tab === 'subidas' && <section className="ck-card ck-lista" aria-label="Ventas subidas">
          {!d.subidas.length ? <div className="ck-empty"><div className="ck-empty__t">Todavía no se ha subido nada desde un equipo.</div></div>
            : <div className="ck-filas-cont"><div className="ck-filas is-sinchk vt-eq-subidas" role="table" aria-label="Ventas subidas">
              <div className="ck-fila is-cab" role="row"><span role="columnheader">Factura</span><span role="columnheader">Equipo · cajero</span><span role="columnheader">Vendida → subida</span><span role="columnheader">Total</span><span role="columnheader" className="ck-fila__acts">Acciones</span></div>
              {d.subidas.map((s) => <div key={s.id} className="ck-fila" role="row">
                <div className="ck-fila__t"><b>{s.numero}</b><small>{s.ncf || 'e-CF en proceso'}{s.cita_id ? ' · en la Agenda' : ''}</small></div>
                <div className="ck-fila__t"><span className="ck-fila__lbl">Equipo</span><b>{s.equipo}</b><small>{s.cajero}</small></div>
                <div className="ck-fila__t"><span className="ck-fila__lbl">Vendida</span><b>{fh(s.emitida_en)}</b><small>subida {fh(s.subida_en)}</small></div>
                <div className="ck-fila__t"><span className="ck-fila__lbl">Total</span><b className="vt-num">{dinero(s.total)}</b><small>{s.estado === 'pagada' ? 'Pagada' : s.estado}</small></div>
                <div className="ck-fila__acts"><Link className="ck-btn ck-btn--ghost ck-btn--sm" to={`/ventas/${s.id}`}><Icono n="eye" /> Ver</Link></div>
              </div>)}
            </div></div>}
        </section>}
        {tab === 'revisar' && <section className="ck-card ck-lista" aria-label="Por revisar">
          {!d.revisar.length ? <div className="ck-empty"><div className="ck-empty__t">Nada por revisar: todo lo vendido sin conexión se subió bien.</div></div>
            : <div className="ck-filas-cont"><div className="ck-filas is-sinchk vt-eq-revisar" role="table" aria-label="Por revisar">
              <div className="ck-fila is-cab" role="row"><span role="columnheader">Venta</span><span role="columnheader">Motivo</span><span role="columnheader">Intentos</span><span role="columnheader" className="ck-fila__acts">Acciones</span></div>
              {d.revisar.map((r) => <div key={r.uuid} className="ck-fila" role="row">
                <div className="ck-fila__t"><b>{r.numero || r.uuid.slice(0, 8).toUpperCase()}</b><small>{r.equipo} · {dinero(r.total)}</small></div>
                <div className="ck-fila__t"><span className="ck-fila__lbl">Motivo</span><span>{r.motivo}</span></div>
                <div className="ck-fila__t"><span className="ck-fila__lbl">Intentos</span><b>{r.intentos}</b><small>último {fh(r.actualizado_en)}</small></div>
                <div className="ck-fila__acts"><span className="ck-tag ck-tag--warn">Sigue en el equipo</span></div>
              </div>)}
            </div></div>}
          <p className="ck-hint vt-eq-hint"><Icono n="info" /> Estas ventas siguen guardadas en el equipo y se reintentan solas. Corrige la causa (por ejemplo, el permiso del cajero) y se suben en el próximo intento.</p>
        </section>}
        {tab === 'equipos' && <section className="ck-card ck-lista" aria-label="Equipos">
          {!d.equipos.length ? <div className="ck-empty"><div className="ck-empty__t">No hay equipos activados. Se activan desde el POS: ⋯ › Sin conexión.</div></div>
            : <div className="ck-filas-cont"><div className="ck-filas is-sinchk vt-eq-equipos" role="table" aria-label="Equipos">
              <div className="ck-fila is-cab" role="row"><span role="columnheader">Equipo</span><span role="columnheader">Última conexión</span><span role="columnheader">Facturas disponibles</span><span role="columnheader" className="ck-fila__acts">Acciones</span></div>
              {d.equipos.map((e) => <div key={e.id} className="ck-fila" role="row">
                <div className="ck-fila__t"><b>{e.nombre}</b><small><span className={`ck-tag ${e.estado === 'activo' ? 'ck-tag--ok' : 'ck-tag--danger'}`}>{e.estado === 'activo' ? 'Activo' : 'Revocado'}</span></small></div>
                <div className="ck-fila__t"><span className="ck-fila__lbl">Última conexión</span><b>{fh(e.ultima_conexion)}</b></div>
                <div className="ck-fila__t"><span className="ck-fila__lbl">Disponibles</span><b className="vt-num">{e.disponibles.toLocaleString('es-DO')}</b>{!!e.pendientes && <small>{e.pendientes} por subir</small>}</div>
                <div className="ck-fila__acts">{e.estado === 'activo' && <Boton variante="ghost" tamano="sm" icono="ban" onClick={() => void revocar(e)}>Revocar</Boton>}</div>
              </div>)}
            </div></div>}
        </section>}
      </>}</EstadoCarga>
    </div>
  );
}
