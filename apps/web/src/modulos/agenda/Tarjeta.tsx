import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Origen } from './Origen';
import type { CitaAgenda, OpcionesAgenda } from '@ecovita/shared';
import { Boton, BotonEnlace, BotonIcono, Icono, useCapa } from '@/kit';
import { rutaHcPaciente } from '../historia/rutas';
import type { AccionCita } from './Detalle';
import { colorDe, diaLargo, dinero, h12, nombreEstado } from './util';
import '@/kit/estilos/modulos/agenda.css';

/**
 * Tarjeta flotante de la cita (la del CRM, al estilo de Google Calendar): aparece junto a la cita al hacer clic y trae
 * lo del momento — marcar llegada / pasar a atención / completar, cobrar, llamar o escribir, editar. Se mueve
 * arrastrando su asa. El expediente completo de la cita (paciente, historial, notificaciones, menú de estados) sigue en
 * el panel de la derecha: «Ver detalle completo». En el celular sale como hoja desde abajo.
 */
export interface Rapida { c: CitaAgenda; el: HTMLElement | null }
interface Props { r: Rapida | null; op: OpcionesAgenda; hoy: string; onCerrar: () => void; accion: (c: CitaAgenda, a: AccionCita) => void; detalle: (c: CitaAgenda) => void }
const ANCHO = 360;
const wa = (t: string) => `https://wa.me/${(t.replace(/\D/g, '').length === 10 ? '1' : '') + t.replace(/\D/g, '')}`;

export function Tarjeta({ r, op, hoy, onCerrar, accion, detalle }: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  useCapa(!!r, onCerrar);

  // Junto a la cita: a la derecha si cabe, si no a la izquierda; nunca fuera de la pantalla
  useLayoutEffect(() => {
    if (!r) return setPos(null);
    const alto = caja.current?.offsetHeight ?? 420;
    const b = r.el?.getBoundingClientRect();
    if (!b) return setPos({ x: (innerWidth - ANCHO) / 2, y: Math.max(16, (innerHeight - alto) / 2) });
    const lim = (x: number, y: number) => setPos({ x: Math.min(Math.max(12, x), innerWidth - ANCHO - 12), y: Math.min(Math.max(12, y), Math.max(12, innerHeight - alto - 12)) });
    // Cita angosta (semana, mes): al lado. Cita a todo el ancho (día): debajo (o encima), centrada en ella
    if (b.width < 480) return lim(b.right + 12 + ANCHO < innerWidth - 12 ? b.right + 12 : b.left - 12 - ANCHO, b.top - 24);
    lim(b.left + Math.min(b.width, 520) / 2 - ANCHO / 2, b.bottom + 8 + alto < innerHeight ? b.bottom + 8 : b.top - alto - 8);
  }, [r]);
  // Clic fuera la cierra (no si se pulsa otra cita: esa abre la suya)
  useEffect(() => {
    if (!r) return;
    const fuera = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (!caja.current?.contains(t) && !t.closest('.ag-bloque, .ag-chip, .swal2-container, .ck-menu, .ck-modal-ov, .ck-drawer')) onCerrar();
    };
    document.addEventListener('pointerdown', fuera, true);
    return () => document.removeEventListener('pointerdown', fuera, true);
  }, [r, onCerrar]);

  // Mover la tarjeta arrastrando el asa del encabezado
  const agarrar = (e: React.PointerEvent) => {
    if (!pos || e.button !== 0 || innerWidth < 640) return;
    const dx = e.clientX - pos.x, dy = e.clientY - pos.y;
    const mover = (m: PointerEvent) => setPos({ x: Math.min(Math.max(8, m.clientX - dx), innerWidth - ANCHO - 8), y: Math.min(Math.max(8, m.clientY - dy), innerHeight - 80) });
    const soltar = () => { removeEventListener('pointermove', mover); removeEventListener('pointerup', soltar); caja.current?.classList.remove('is-moviendo'); };
    caja.current?.classList.add('is-moviendo');
    addEventListener('pointermove', mover); addEventListener('pointerup', soltar);
  };

  if (!r) return null;
  const c = r.c;
  const activa = ['pendiente', 'confirmada'].includes(c.estado);
  const esHoy = c.fecha.slice(0, 10) === hoy;
  const pe = op.perm.cambiarEstado;
  // La acción que toca ahora, con su pregunta (como «¿Ya llegó? · Marcar llegada» del CRM)
  const paso: [AccionCita, string, string, string] | null = !pe || !activa ? null
    : esHoy && !c.hora_llegada ? ['llegada', '¿Ya llegó?', 'Marcar llegada', 'log-in']
    : esHoy && !c.hora_inicio_atencion ? ['atencion', `En sala desde las ${h12(c.hora_llegada!.slice(11, 16))}`, 'Pasar a atención', 'megaphone']
    : esHoy ? ['completada', 'En atención', 'Completar', 'flag']
    : c.estado === 'pendiente' ? ['confirmada', 'Sin confirmar', 'Confirmar', 'circle-check'] : null;
  const hacer = (a: AccionCita) => { accion(c, a); if (['cobrar', 'editar', 'recibo'].includes(a)) onCerrar(); };
  const cobrable = pe && !c.pagado && Number(c.costo_final) > 0 && !['cancelada', 'no_show'].includes(c.estado);

  return (
    <div ref={caja} className="ag-tar" role="dialog" aria-modal="false" aria-label={`Cita de ${c.nombre}`} style={{ ['--k' as string]: colorDe(c), left: pos?.x, top: pos?.y, visibility: pos ? 'visible' : 'hidden' }}>
      <header className="ag-tar__cab" onPointerDown={agarrar}>
        <span className="ag-tar__asa" aria-hidden="true"><Icono n="grip-vertical" style={{ rotate: "90deg" }} /></span>
        <div className="ag-tar__quien">
          <span className="ag-tar__av" aria-hidden="true">{(c.nombre.trim()[0] ?? '?').toUpperCase()}</span>
          <b>{c.nombre || 'Sin nombre'}</b>
        </div>
        <div className="ag-tar__chips">
          <span>{nombreEstado(c)}{c.turno ? ` · ${c.turno}` : ''}</span>
          {c.urgente && <span className="is-urg">Urgente</span>}
          <Origen c={c} />
        </div>
        <BotonIcono icono="x" etiqueta="Cerrar" className="ag-tar__x" onClick={onCerrar} />
      </header>
      <div className="ag-tar__cuerpo">
        {paso && (
          <div className="ag-tar__paso">
            <span><Icono n={paso[3]} /> {paso[1]}</span>
            <Boton variante="primary" tamano="sm" icono={paso[3]} onClick={() => hacer(paso[0])}>{paso[2]}</Boton>
          </div>
        )}
        <p className="ag-tar__cuando"><Icono n="calendar" /><span>{diaLargo(c.fecha)} · {c.hora ? h12(c.hora) : 'Sin hora'} <small>· {c.duracion} min</small></span></p>
        {c.medico_nombre && <p className="ag-tar__cuando"><Icono n="stethoscope" /><span>{c.medico_nombre}</span></p>}
        <ul className="ag-tar__est">
          {(c.estudios.length ? c.estudios : [{ estudio: c.estudio ?? '—', costo: c.costo_final ?? 0 }]).map((e, i) => <li key={i}><span>{e.estudio}</span><b>{dinero(e.costo)}</b></li>)}
        </ul>
        <div className="ag-tar__cobro">
          <span>Total <b>{dinero(c.costo_final ?? 0)}</b></span>
          {c.pagado ? <span className="ck-tag ck-tag--ok"><Icono n="badge-check" /> Cobrada</span> : Number(c.costo_final) > 0 ? <span className="ck-tag ck-tag--warn">Sin cobrar</span> : null}
          {cobrable && <Boton variante="soft" tamano="sm" icono="banknote" onClick={() => hacer('cobrar')}>Cobrar</Boton>}
          {c.pagado && <Boton variante="ghost" tamano="sm" icono="printer" onClick={() => hacer('recibo')}>Recibo</Boton>}
        </div>
        {c.telefono && (
          <div className="ag-tar__contacto">
            <a className="ck-btn ck-btn--ghost ck-btn--sm" href={`tel:${c.telefono}`}><Icono n="phone" /> {c.telefono}</a>
            <a className="ck-btn ck-btn--ghost ck-btn--sm ag-tar__wa" href={wa(c.telefono)} target="_blank" rel="noopener"><Icono n="message-circle" /> WhatsApp</a>
          </div>
        )}
        {c.notas && <p className="ag-tar__nota"><Icono n="sticky-note" /> {c.notas}</p>}
      </div>
      <footer className="ag-tar__pie">
        {op.perm.editar && activa && <Boton variante="ghost" tamano="sm" icono="pencil" onClick={() => hacer('editar')}>Editar</Boton>}
        {op.perm.hc && c.paciente_id && esHoy && activa && <BotonEnlace variante="ghost" tamano="sm" icono="stethoscope" href={rutaHcPaciente(c.paciente_id, { nueva: true, cita: c.id })}>Atender</BotonEnlace>}
        <Boton variante="soft" tamano="sm" icono="panel-right" onClick={() => { onCerrar(); detalle(c); }}>Ver detalle completo</Boton>
      </footer>
    </div>
  );
}
