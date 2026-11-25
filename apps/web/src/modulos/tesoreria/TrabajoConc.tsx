import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { LineaExtracto } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Modal, confirmar, toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/**
 * Pantalla de trabajo de una conciliación (fin-7d1): el cuadre (banco ± tránsito contra libro ± lo no registrado), las
 * líneas del extracto con su estado y acciones (emparejar con un movimiento del mismo monto, registrar lo que falta,
 * ignorar, soltar) y los movimientos del libro que el banco aún no refleja. Cerrar solo con diferencia cero.
 */
const fd = (f: string) => new Date(`${f}T12:00`).toLocaleDateString('es-DO', { day: '2-digit', month: 'short' });
const EST = { pendiente: ['Pendiente', 'warn'], emparejada: ['Emparejada', 'ok'], creada: ['Registrada', 'info'], ignorada: ['Ignorada', ''] } as const;

export function TrabajoConc({ id }: { id: number }) {
  const { puede } = useAuth(), editar = puede('puede_editar_contabilidad'), ir = useNavigate();
  const { datos: d, error, recargar } = useConsulta(`/api/tesoreria/conciliacion?id=${id}`, () => api.conciliacion(id), { mantener: true });
  const cat = useConsulta('/api/tesoreria/catalogo', api.catalogo, { activa: editar }).datos;
  const [eleg, setEleg] = useState(0), [reg, setReg] = useState<LineaExtracto | null>(null), [contra, setContra] = useState(0), [oc, setOc] = useState(false);
  const hacer = async (fn: () => Promise<{ mensaje: string }>) => { setOc(true); try { toast('ok', (await fn()).mensaje); setEleg(0); await recargar(); } catch (e) { toast('error', (e as Error).message); } finally { setOc(false); } };
  if (error && !d) return <div className="ck-card ck-empty ck-empty--err"><div className="ck-empty__t">No se pudo cargar</div><div className="ck-empty__s">{String(error)}</div></div>;
  if (!d) return <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>;
  const k = d.conciliacion, r = d.resumen, abierta = k.estado === 'abierta' && editar, cuadra = Math.abs(r.diferencia) < 0.005;
  const libres = d.libro.filter((m) => !m.emparejado);
  const acc = async (a: 'cerrar' | 'reabrir' | 'eliminar') => {
    if (a !== 'cerrar' && !(await confirmar({ title: a === 'eliminar' ? '¿Eliminar esta conciliación?' : '¿Reabrir la conciliación?', text: a === 'eliminar' ? 'Se descartan las líneas importadas; el libro no cambia.' : 'Los movimientos dejan de estar conciliados hasta que la cierres otra vez.', icon: 'warning', confirmButtonText: a === 'eliminar' ? 'Eliminar' : 'Reabrir' })).isConfirmed) return;
    await hacer(() => api.concAccion(id, a));
    if (a === 'eliminar') ir('/tesoreria?tab=conciliacion');
  };
  return (
    <div className="ck-apilado">
      <section className="ck-card cc-cuadre" aria-label="Cuadre">
        <div><small>Saldo según el banco</small><b>{api.dinero(r.saldo_extracto)}</b>
          <span>+ depósitos en tránsito {api.dinero(r.transito_entradas)}</span><span>− retiros/cheques en tránsito {api.dinero(r.transito_salidas)}</span>
          <em>= {api.dinero(r.banco_ajustado)}</em></div>
        <div><small>Saldo según el libro</small><b>{api.dinero(r.saldo_libros)}</b>
          <span>± lo que el banco registró y el libro no {api.dinero(r.banco_sin_libro)}</span><span>&nbsp;</span>
          <em>= {api.dinero(r.libros_ajustado)}</em></div>
        <div className={`cc-dif${cuadra ? ' is-ok' : ' is-mal'}`}><small>Diferencia</small><b>{cuadra ? 'Cuadra' : api.dinero(r.diferencia)}</b>
          <span>{k.pendientes ? `${k.pendientes} línea(s) pendientes` : 'Todas las líneas resueltas'}</span>
          {abierta && <div className="cc-dif__acc"><Boton variante="ghost" tamano="sm" icono="wand-sparkles" disabled={oc} onClick={() => void hacer(() => api.concAuto(id))}>Emparejar solas</Boton>
            <Boton variante="primary" tamano="sm" icono="lock" disabled={oc || !cuadra || k.pendientes > 0} onClick={() => void acc('cerrar')}>Cerrar conciliación</Boton></div>}
          {k.estado === 'cerrada' && editar && <div className="cc-dif__acc"><Boton variante="ghost" tamano="sm" icono="lock-open" onClick={() => void acc('reabrir')}>Reabrir</Boton></div>}</div>
      </section>
      <div className="cc-dos">
        <section className="ck-card cc-col" aria-label="Extracto del banco">
          <h2 className="ts-h2"><Icono n="file-text" /> Extracto del banco <small>{d.lineas.length} líneas</small></h2>
          <ul className="cc-lineas">{d.lineas.map((l) => { const [t, tono] = EST[l.estado], cand = libres.filter((m) => Math.abs(m.monto - l.monto) < 0.005); return (
            <li key={l.id} className={`is-${l.estado}`}>
              <div className="cc-l__t"><b>{fd(l.fecha)} · {l.descripcion || 'Sin descripción'}</b><small>{l.referencia && `Ref. ${l.referencia} · `}{l.mov ? `↔ ${l.mov}` : ''}</small></div>
              <b className={`vt-num ${l.monto < 0 ? 'ts-sale' : 'ts-entra'}`}>{api.dinero(l.monto)}</b>
              <span className={`ck-tag${tono ? ` ck-tag--${tono}` : ''}`}>{t}{l.auto ? ' · sola' : ''}</span>
              {abierta && <span className="cc-l__acc">{l.estado === 'pendiente' ? <>
                <BotonIcono icono="link" etiqueta="Emparejar con un movimiento" onClick={() => setEleg(eleg === l.id ? 0 : l.id)} />
                <BotonIcono icono="plus" etiqueta="Registrar en el libro" onClick={() => { setReg(l); setContra(0); }} />
                <BotonIcono icono="eye-off" etiqueta="Ignorar" onClick={() => void hacer(() => api.concLinea({ linea_id: l.id, accion: 'ignorar' }))} /></>
                : l.estado === 'ignorada' ? <BotonIcono icono="undo-2" etiqueta="Volver a pendiente" onClick={() => void hacer(() => api.concLinea({ linea_id: l.id, accion: 'volver' }))} />
                  : <BotonIcono icono="x" etiqueta="Soltar" onClick={() => void hacer(() => api.concLinea({ linea_id: l.id, accion: 'soltar' }))} />}</span>}
              {eleg === l.id && <div className="cc-elegir">{cand.length ? cand.map((m) => <button key={m.id} type="button" className="ck-chip" onClick={() => void hacer(() => api.concLinea({ linea_id: l.id, accion: 'emparejar', movimiento_id: m.id }))}>
                {fd(m.fecha)} · {m.descripcion || m.tipo} · {api.dinero(m.monto)}</button>) : <small>No hay movimientos libres de {api.dinero(l.monto)}: regístralo con «+».</small>}</div>}
            </li>); })}</ul>
        </section>
        <section className="ck-card cc-col" aria-label="Libro sin emparejar">
          <h2 className="ts-h2"><Icono n="book-open" /> En el libro y no en el extracto <small>{libres.length}</small></h2>
          {!libres.length ? <p className="ck-hint">Todo el libro hasta el corte está en el extracto.</p> : <ul className="cc-lineas">{libres.map((m) => (
            <li key={m.id}><div className="cc-l__t"><b>{fd(m.fecha)} · {m.descripcion || m.tipo}</b><small>{m.referencia && `Ref. ${m.referencia}`}</small></div>
              <b className={`vt-num ${m.monto < 0 ? 'ts-sale' : 'ts-entra'}`}>{api.dinero(m.monto)}</b><span className="ck-tag">En tránsito</span></li>))}</ul>}
          <p className="ck-hint">Normal: cheques que el beneficiario no ha cobrado o depósitos que el banco acredita al día siguiente. Si es un error del libro, corrígelo en la <Link to={`/tesoreria/banco/${k.banco_id}`}>cuenta</Link>.</p>
        </section>
      </div>
      {abierta && <p className="cc-pie"><Boton variante="ghost" tamano="sm" icono="trash-2" onClick={() => void acc('eliminar')}>Eliminar esta conciliación</Boton></p>}
      {reg && <Modal abierto onCerrar={() => setReg(null)} titulo="Registrar en el libro" subtitulo={`${fd(reg.fecha)} · ${reg.descripcion} · ${api.dinero(reg.monto)}`} icono="plus"
        pie={<><Boton variante="ghost" onClick={() => setReg(null)}>Cancelar</Boton><Boton variante="primary" icono="check" ocupado={oc} onClick={() => void hacer(() => api.concLinea({ linea_id: reg.id, accion: 'registrar', contrapartida_id: contra })).then(() => setReg(null))}>Registrar</Boton></>}>
        <p className="ck-hint">Se crea un {reg.monto < 0 ? 'cargo' : 'crédito'} en la cuenta con la fecha del extracto. Elige la contrapartida (p. ej. «Gastos bancarios» o «Intereses ganados») para crear también su asiento.</p>
        <label className="ck-field"><span className="ck-lbl">Contrapartida</span><select className="ck-select" value={contra} onChange={(e) => setContra(Number(e.target.value))}>
          <option value={0}>Sin asiento por ahora</option>{cat?.cuentas.map((c) => <option key={c.id} value={c.id}>{c.codigo} · {c.nombre}</option>)}</select></label>
      </Modal>}
    </div>
  );
}
