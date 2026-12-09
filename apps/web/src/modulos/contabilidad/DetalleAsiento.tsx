import { Link } from 'react-router-dom';
import { ESTADO_ASIENTO } from '@ecovita/shared';
import { Boton, Icono, Modal, confirmar, toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/**
 * Un asiento (fin-8a): fecha, diario, período, origen (con enlace al documento y cómo se deshace si es automático) y sus
 * líneas con el cuadre. Borrador: editar, confirmar o eliminar. Confirmado manual: cancelar (o reversa con fecha de hoy si
 * su período está cerrado). Los automáticos no se tocan aquí.
 */
export function DetalleAsiento({ id, onEditar, onCerrar }: { id: number | string; onEditar: (id: number) => void; onCerrar: () => void }) {
  const { puede } = useAuth(), editar = puede('puede_editar_contabilidad'), crear = puede('puede_crear_contabilidad');
  const { datos: a, error, recargar } = useConsulta(`/api/contabilidad/asiento?id=${id}`, () => api.asiento(id));
  const hacer = async (accion: string, motivo = '') => { try { toast('ok', (await api.accionAsiento(id, accion, motivo)).mensaje); if (accion === 'eliminar') onCerrar(); else await recargar(); } catch (e) { toast('error', (e as Error).message); } };
  const cancelar = async () => {
    const x = await confirmar({ title: `¿Cancelar el asiento ${a?.numero}?`, text: 'Si su período está cerrado, se crea un asiento al revés con fecha de hoy y el mes cerrado no cambia.', icon: 'warning',
      input: 'text', inputPlaceholder: 'Motivo (obligatorio)', confirmButtonText: 'Cancelar asiento', confirmButtonColor: '#dc2626',
      inputValidator: (v: string) => (String(v ?? '').trim().length < 4 ? 'Escribe el motivo (mínimo 4 letras).' : undefined) });
    if (x.isConfirmed) await hacer('cancelar', String(x.value));
  };
  const eliminar = async () => { if ((await confirmar({ title: `¿Eliminar el borrador ${a?.numero}?`, icon: 'warning', confirmButtonText: 'Eliminar' })).isConfirmed) await hacer('eliminar'); };
  const td = a ? a.detalle.reduce((s, l) => s + l.debe, 0) : 0, th = a ? a.detalle.reduce((s, l) => s + l.haber, 0) : 0;
  const [et, tono] = a ? ESTADO_ASIENTO[a.estado] : ['', ''], manual = a?.origen === 'Manual';
  return (
    <Modal abierto onCerrar={onCerrar} icono="book-open" tamano="lg" titulo={a ? `Asiento ${a.numero}` : 'Asiento'}
      subtitulo={a ? <span className="cp-sub"><span className={`ck-tag ck-tag--${tono}`}>{et}</span><span>{api.fd(a.fecha)}{a.periodo ? ` · ${a.periodo}` : ''}</span></span> : undefined}
      pie={a && <>{a.estado === 'borrador' && editar && <Boton variante="ghost" icono="trash-2" onClick={() => void eliminar()}>Eliminar</Boton>}
        {a.estado === 'confirmado' && manual && editar && <Boton variante="ghost" icono="ban" onClick={() => void cancelar()}>Cancelar asiento</Boton>}
        <span className="cp-pie">{a.estado === 'borrador' && crear && <Boton variante="ghost" icono="pencil" onClick={() => onEditar(a.id)}>Editar</Boton>}
          {a.estado === 'borrador' && editar && <Boton variante="primary" icono="check" onClick={() => void hacer('confirmar')}>Confirmar</Boton>}
          {a.estado !== 'borrador' && <Boton variante="ghost" onClick={onCerrar}>Cerrar</Boton>}</span></>}>
      {error && !a ? <p className="vt-mal">{String(error)}</p> : !a ? <div className="eco-esqueleto"><i /><i /></div> : <div className="ck-apilado">
        <div className="cp-cab">
          <div><small>Diario</small><b>{a.diario || '—'}</b></div>
          <div><small>Origen</small><b>{a.origen}</b>{a.ruta ? <Link to={a.ruta} onClick={onCerrar}>Ver el documento</Link> : a.referencia && <span>{a.referencia}</span>}</div>
          <div><small>Concepto · centro</small><b>{a.concepto || '—'}</b><span>{a.centro}</span></div>
          <div><small>Registró</small><b>{a.por || '—'}</b></div>
        </div>
        <p className="ctb-desc-larga">{a.descripcion}</p>
        {!manual && a.estado === 'confirmado' && <p className="ck-hint ctb-auto"><Icono n="sparkles" /> Asiento automático: no se cancela aquí. {a.deshacer}.</p>}
        <div className="ctb-lineas" role="table" aria-label="Líneas del asiento">
          <div className="ctb-lineas__cab" role="row"><span>Cuenta</span><span>Detalle</span><span>Debe</span><span>Haber</span></div>
          {a.detalle.map((l, i) => <div key={l.id ?? i} className="ctb-lineas__fila" role="row"><span className={l.haber ? 'ctb-haber' : ''}>{l.cuenta}</span><small>{l.descripcion}</small>
            <b className="vt-num">{l.debe ? api.dinero(l.debe) : ''}</b><b className="vt-num">{l.haber ? api.dinero(l.haber) : ''}</b></div>)}
          <div className="ctb-lineas__tot" role="row"><span>Totales</span><span>{Math.abs(td - th) < 0.005 ? <span className="ck-tag ck-tag--ok"><Icono n="check" /> Cuadra</span> : <span className="ck-tag ck-tag--danger">No cuadra</span>}</span>
            <b className="vt-num">{api.dinero(td)}</b><b className="vt-num">{api.dinero(th)}</b></div>
        </div>
      </div>}
    </Modal>
  );
}
