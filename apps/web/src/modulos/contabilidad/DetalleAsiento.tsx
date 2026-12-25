import { Link } from 'react-router-dom';
import { ESTADO_ASIENTO } from '@ecovita/shared';
import { Apilado, Boton, Cargando, Icono, Modal, confirmar, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { ACCIONES, DATO, DATOS, MAL, NOTA, tono } from '../tesoreria/clases';
import { CAB_TABLA, RENGLON_TABLA } from './clases';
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
  const [et, tn] = a ? ESTADO_ASIENTO[a.estado] : ['', ''], manual = a?.origen === 'Manual';
  return (
    <Modal abierto onCerrar={onCerrar} icono="book-open" tamano="lg" titulo={a ? `Asiento ${a.numero}` : 'Asiento'}
      subtitulo={a ? <span className="inline-flex flex-wrap items-center gap-2"><Insignia tono={tono(tn)}>{et}</Insignia><span>{api.fd(a.fecha)}{a.periodo ? ` · ${a.periodo}` : ''}</span></span> : undefined}
      pie={a && <>{a.estado === 'borrador' && editar && <Boton variante="ghost" icono="trash-2" onClick={() => void eliminar()}>Eliminar</Boton>}
        {a.estado === 'confirmado' && manual && editar && <Boton variante="ghost" icono="ban" onClick={() => void cancelar()}>Cancelar asiento</Boton>}
        <span className={ACCIONES}>{a.estado === 'borrador' && crear && <Boton variante="ghost" icono="pencil" onClick={() => onEditar(a.id)}>Editar</Boton>}
          {a.estado === 'borrador' && editar && <Boton variante="primary" icono="check" onClick={() => void hacer('confirmar')}>Confirmar</Boton>}
          {a.estado !== 'borrador' && <Boton variante="ghost" onClick={onCerrar}>Cerrar</Boton>}</span></>}>
      {error && !a ? <p className={MAL}>{String(error)}</p> : !a ? <Cargando /> : <Apilado>
        <div className={DATOS}>
          <div className={DATO}><small>Diario</small><b>{a.diario || '—'}</b></div>
          <div className={DATO}><small>Origen</small><b>{a.origen}</b>{a.ruta ? <Link className="text-sm text-primary dark:text-primary-claro" to={a.ruta} onClick={onCerrar}>Ver el documento</Link> : a.referencia && <span>{a.referencia}</span>}</div>
          <div className={DATO}><small>Concepto · centro</small><b>{a.concepto || '—'}</b><span>{a.centro}</span></div>
          <div className={DATO}><small>Registró</small><b>{a.por || '—'}</b></div>
        </div>
        <p className="m-0 text-base font-medium">{a.descripcion}</p>
        {!manual && a.estado === 'confirmado' && <p className={NOTA}><Icono n="sparkles" /> Asiento automático: no se cancela aquí. {a.deshacer}.</p>}
        <div className="grid min-w-0" role="table" aria-label="Líneas del asiento">
          <div className={cn(RENGLON_TABLA, CAB_TABLA, 'max-sm:hidden sm:grid-cols-ctb-lineas [&>:nth-child(n+3)]:text-right')} role="row"><span>Cuenta</span><span>Detalle</span><span>Debe</span><span>Haber</span></div>
          {a.detalle.map((l, i) => <div key={l.id ?? i} className={cn(RENGLON_TABLA, 'grid-cols-ctb-est sm:grid-cols-ctb-lineas [&>b]:text-right [&>b]:tabular-nums')} role="row">
            <span className={cn('min-w-0', l.haber > 0 && 'pl-6')}>{l.cuenta}</span><small className="min-w-0 text-xs text-muted-foreground max-sm:order-last max-sm:col-span-2">{l.descripcion}</small>
            <b className={cn(!l.debe && 'max-sm:hidden')}>{l.debe ? api.dinero(l.debe) : ''}</b><b className={cn(!l.haber && 'max-sm:hidden')}>{l.haber ? api.dinero(l.haber) : ''}</b></div>)}
          <div className={cn(RENGLON_TABLA, 'grid-cols-ctb-est border-b-0 font-bold sm:grid-cols-ctb-lineas [&>b]:text-right [&>b]:tabular-nums')} role="row"><span>Totales</span>
            <span>{Math.abs(td - th) < 0.005 ? <Insignia tono="ok" icono="check">Cuadra</Insignia> : <Insignia tono="peligro">No cuadra</Insignia>}</span>
            <b>{api.dinero(td)}</b><b>{api.dinero(th)}</b></div>
        </div>
      </Apilado>}
    </Modal>
  );
}
