import { useState, type ReactNode } from 'react';
import { NOMBRE_TIPO_TURNO, horasSemana, resumenTurno, type AsignacionFila, type SedePonche, type TurnoFila } from '@ecovita/shared';
import { Boton, BotonIcono, Celda, Icono, Tabla, Vacio, confirmar, nf, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { APOYO, TITULO } from '../clases';
import { CLAVE_HORARIOS, borrarPin, borrarTurno, horarios, quitarTurno } from './api';
import { ModalAsignar } from './ModalAsignar';
import { ModalSede } from './ModalSede';
import { ModalTurno } from './ModalTurno';

/**
 * Ponche › Horarios (pon-1, docs/propuesta-ponche.md): los turnos, quién trabaja en cuál y en qué sede, y la ubicación de
 * cada sede para marcar con el teléfono. Los médicos sin turno muestran su horario de la Agenda (D1). Lo cambia quien
 * gestiona el ponche; las marcas llegan en pon-2.
 */
export function Bloque({ titulo, icono, accion, children }: { titulo: string; icono: string; accion?: ReactNode; children: ReactNode }) {
  return (
    <section className="ck-card ck-lista" aria-label={titulo}>
      <div className="ck-lista__tools"><h2 className={TITULO}><Icono n={icono} /> {titulo}</h2>{accion && <span className="ml-auto">{accion}</span>}</div>
      {children}
    </section>
  );
}
const fecha = (f: string) => new Date(`${f}T12:00:00`).toLocaleDateString('es-DO', { weekday: 'short', day: 'numeric', month: 'short' });
const dia = (f: string) => new Date(`${f}T12:00:00`).toLocaleDateString('es-DO', { day: 'numeric', month: 'short', year: 'numeric' });

/** cfg-nom (C2/C3): «personas» (Nómina › Ponche › Horarios) o «turnos» (turnos y sedes, en Configuraciones › Nómina). */
export function Horarios({ parte = 'personas' }: { parte?: 'personas' | 'turnos' }) {
  const { datos: d, error } = useConsulta(CLAVE_HORARIOS, horarios);
  const [turno, setTurno] = useState<TurnoFila | 'nuevo' | null>(null);
  const [asignar, setAsignar] = useState<AsignacionFila | null>(null);
  const [sede, setSede] = useState<SedePonche | null>(null);
  if (error && !d) return <Vacio error icono="wifi-off" titulo="No se pudieron cargar los horarios" detalle={String(error)} />;
  if (!d) return <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>;
  const ed = d.editar, A = ed ? ' 5.5rem' : '';
  const quitar = async (t: TurnoFila) => {
    if (!(await confirmar({ title: `¿Eliminar el turno «${t.nombre}»?`, icon: 'warning', confirmButtonText: 'Eliminar' })).isConfirmed) return;
    try { toast('ok', (await borrarTurno(t.id)).mensaje); } catch (e) { toast('error', (e as Error).message); }
  };
  const quitarPin = async (p: AsignacionFila) => {
    if (!(await confirmar({ title: `¿Borrar el PIN del kiosco de ${p.nombre}?`, text: 'Lo usa si lo olvidó o quedó bloqueado; pone uno nuevo desde «Ponchar».', icon: 'warning', confirmButtonText: 'Borrar PIN' })).isConfirmed) return;
    try { toast('ok', (await borrarPin(p.empleado_id)).mensaje); } catch (e) { toast('error', (e as Error).message); }
  };
  // BTN-004: quita el turno que viene o, si no hay, termina hoy el vigente.
  const sinTurno = async (p: AsignacionFila) => {
    const texto = p.proximo_turno ? `Se borra «${p.proximo_turno}», que empezaba el ${dia(p.proximo_desde!)}, y sigue con el de hoy.`
      : 'El turno termina hoy; desde mañana queda sin turno. Sus marcas no se borran.';
    if (!(await confirmar({ title: `¿Quitar el turno de ${p.nombre}?`, text: texto, icon: 'warning', confirmButtonText: 'Quitar turno' })).isConfirmed) return;
    try { toast('ok', (await quitarTurno(p.empleado_id)).mensaje); } catch (e) { toast('error', (e as Error).message); }
  };
  return (
    <section className="ck-apilado">
      {parte === 'turnos' && <Bloque titulo="Turnos" icono="clock" accion={ed && <Boton tamano="sm" icono="plus" onClick={() => setTurno('nuevo')}>Nuevo turno</Boton>}>
        {d.turnos.length ? <Tabla etiqueta="Turnos" cols={`minmax(10rem, 1.2fr) minmax(6rem, .6fr) minmax(14rem, 2.4fr) minmax(6rem, .6fr) minmax(6rem, .6fr)${A}`}
          cabeceras={['Turno', 'Tipo', 'Horario', { texto: 'Horas/semana', num: true }, { texto: 'Personas', num: true }]} acciones={ed}>
          {d.turnos.map((t) => <div key={t.id} role="row" className="ck-fila">
            <div className="ck-fila__main ck-fila__t" role="cell"><b>{t.nombre}</b></div>
            <Celda etiqueta="Tipo">{NOMBRE_TIPO_TURNO[t.tipo]}</Celda>
            <Celda etiqueta="Horario"><span className="tabular-nums">{resumenTurno(t)}</span></Celda>
            <Celda etiqueta="Horas/semana" num><span className="tabular-nums">{nf(horasSemana(t))}</span></Celda>
            <Celda etiqueta="Personas" num><span className="tabular-nums">{nf(t.personas)}</span></Celda>
            {ed && <div className="ck-fila__acts" role="cell">
              <BotonIcono icono="pencil" etiqueta={`Editar ${t.nombre}`} onClick={() => setTurno(t)} />
              <BotonIcono icono="trash-2" etiqueta={`Eliminar ${t.nombre}`} onClick={() => void quitar(t)} /></div>}
          </div>)}
        </Tabla> : <Vacio icono="clock" titulo="Sin turnos todavía" detalle={ed ? 'Crea el primero con «Nuevo turno».' : undefined} />}
      </Bloque>}
      {parte === 'personas' && <Bloque titulo="Quién trabaja cuándo" icono="calendar-clock">
        {d.personas.length ? <Tabla etiqueta="Turnos del personal" cols={`minmax(12rem, 1.6fr) minmax(10rem, 1.2fr) minmax(12rem, 1.8fr) minmax(8rem, 1fr)${ed ? ' 8.5rem' : ''}`}
          cabeceras={['Persona', 'Turno', 'Horario', 'Sede']} acciones={ed}>
          {d.personas.map((p) => {
            const t = d.turnos.find((x) => x.id === p.turno_id);
            return <div key={p.empleado_id} role="row" className="ck-fila">
              <div className="ck-fila__main ck-fila__t" role="cell"><b>{p.nombre}</b>{p.cargo && <small className="block text-muted-foreground">{p.cargo}</small>}</div>
              <Celda etiqueta="Turno">{p.turno ? <>{p.turno}<small className="block text-muted-foreground">desde el {dia(p.desde!)}</small></> : p.agenda ? 'El de la Agenda' : <span className="text-muted-foreground">Sin turno</span>}
                {p.proximo_turno && <small className="block text-muted-foreground">Desde el {dia(p.proximo_desde!)}: {p.proximo_turno}</small>}</Celda>
              <Celda etiqueta="Horario"><span className="tabular-nums">{t ? resumenTurno(t) : p.agenda ?? '—'}</span></Celda>
              <Celda etiqueta="Sede">{p.sede ?? '—'}</Celda>
              {ed && <div className="ck-fila__acts" role="cell"><BotonIcono icono="calendar-clock" etiqueta={`Asignar turno a ${p.nombre}`} onClick={() => setAsignar(p)} />
                {(p.turno || p.proximo_turno) && <BotonIcono icono="calendar-x" etiqueta={`Quitar el turno de ${p.nombre}`} onClick={() => void sinTurno(p)} />}
                {p.pin && <BotonIcono icono="key-round" etiqueta={`Borrar el PIN del kiosco de ${p.nombre}`} onClick={() => void quitarPin(p)} />}</div>}
            </div>;
          })}
        </Tabla> : <Vacio icono="users-round" titulo="No hay personal activo" />}
      </Bloque>}
      {parte === 'turnos' && <Bloque titulo="Sedes para marcar" icono="map-pin">
        <Tabla etiqueta="Sedes" cols={`minmax(12rem, 2fr) minmax(12rem, 1.6fr) minmax(6rem, .6fr)${A}`} cabeceras={['Sede', 'Ubicación', { texto: 'Radio', num: true }]} acciones={ed}>
          {d.sedes.map((s) => <div key={s.id} role="row" className="ck-fila">
            <div className="ck-fila__main ck-fila__t" role="cell"><b>{s.nombre}</b></div>
            <Celda etiqueta="Ubicación">{s.lat != null && s.lng != null ? <span className="tabular-nums">{s.lat.toFixed(5)}, {s.lng.toFixed(5)}</span>
              : <span className="text-muted-foreground">Sin ubicación: no se podrá marcar desde el teléfono</span>}</Celda>
            <Celda etiqueta="Radio" num><span className="tabular-nums">{nf(s.radio_m)} m</span></Celda>
            {ed && <div className="ck-fila__acts" role="cell"><BotonIcono icono="map-pin" etiqueta={`Ubicación de ${s.nombre}`} onClick={() => setSede(s)} /></div>}
          </div>)}
        </Tabla>
      </Bloque>}
      {parte === 'personas' && <p className={APOYO}>{d.feriados.length ? <>Próximos feriados (los de la Agenda): {d.feriados.slice(0, 4).map((f) => `${fecha(f.fecha)} ${f.descripcion}`).join(' · ')}.</>
        : 'No hay feriados cargados para los próximos 90 días (se cargan en Configuraciones › Horarios).'}
        {' '}Los turnos y las sedes se crean en Configuraciones › Nómina y personal.</p>}
      <ModalTurno t={turno} limite={d.config.horas_semana} onCerrar={() => setTurno(null)} />
      <ModalAsignar a={asignar} d={d} onCerrar={() => setAsignar(null)} />
      <ModalSede s={sede} onCerrar={() => setSede(null)} />
    </section>
  );
}
