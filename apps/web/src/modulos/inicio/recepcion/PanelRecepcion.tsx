import type { ReactNode } from 'react';
import type { BloqueDash, DatosDash, RecepcionDash, TareaRecepcion, TarjetaRecepcion } from '@ecovita/shared';
import { Boton, corta } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { hora12 } from '@/lib/horas';
import { REJILLA_MEDICO } from '../clases';
import { FalloBloque, SinInformacion } from '../Estados';
import { FilaMia, Filas, SinFilas, TarjetaMia } from '../piezas';
import { oculto, ordenDe } from '../usePanel';
import { Confirmar, PorCobrar, Riesgo, Sala } from './Citas';
import { useAcciones, type Acciones } from './useAcciones';

/** Panel de Recepción (con-7 · docs/plan-consultorio.md §4.3): cinco tarjetas de hoy y de mañana, en el orden de «Mi panel». */
export function PanelRecepcion({ d, r, privado }: { d: DatosDash; r: RecepcionDash; privado: boolean }) {
  const acciones = useAcciones(privado), p = { privado, acciones, puede: r.puede };
  if (![r.sala, r.cobrar, r.confirmar, r.riesgo, r.tareas].some(Boolean)) return <SinInformacion />;
  const de = <T,>(titulo: string, b: BloqueDash<T> | null, ver: (x: T) => ReactNode) => (!b ? null : b.ok ? ver(b.d) : <FalloBloque titulo={titulo} error={b.error} />);
  const tarjetas: Record<TarjetaRecepcion, ReactNode> = {
    rec_sala: de('Llegadas y sala de espera', r.sala, (x) => <Sala x={x} {...p} />),
    rec_cobrar: de('Por cobrar antes de atender', r.cobrar, (x) => <PorCobrar x={x} {...p} />),
    rec_confirmar: de('Confirmar las citas de mañana', r.confirmar, (x) => <Confirmar x={x} {...p} />),
    rec_riesgo: de('Riesgo de no venir', r.riesgo, (x) => <Riesgo x={x} privado={privado} />),
    rec_tareas: de('Mis tareas', r.tareas, (x) => <Tareas x={x} hoy={d.rango.hoy} {...p} />),
  };
  return <div className={REJILLA_MEDICO}>{ordenDe(d).map((k) => tarjetas[k as TarjetaRecepcion] && <div key={k} className="grid min-w-0">{tarjetas[k as TarjetaRecepcion]}</div>)}</div>;
}

function Tareas({ x, hoy, privado, acciones }: { x: { total: number; vencidas: number; filas: TareaRecepcion[] }; hoy: string; privado: boolean; acciones: Acciones }) {
  // El título es texto libre y puede llevar el nombre de un paciente
  const titulo = (t: TareaRecepcion) => (privado ? 'Tarea' : t.titulo);
  return (
    <TarjetaMia icono="list-checks" titulo="Mis tareas" total={x.total} ver={{ a: '/tareas', texto: 'Ver todas' }}
      nota={x.vencidas ? `${x.vencidas} ${x.vencidas === 1 ? 'vencida' : 'vencidas'} · las de hoy y las atrasadas` : 'Las de hoy y las atrasadas'}>
      {x.filas.length ? <Filas conBotones>{x.filas.map((t) => (
        <FilaMia key={t.id} cuando={t.fecha === hoy ? (t.hora ? hora12(t.hora) : 'Hoy') : corta(t.fecha)} titulo={titulo(t)} detalle={t.paciente && oculto(privado, t.paciente, 'nombre')}
          estado={<>{t.vencida && <Insignia tono="peligro">Vencida</Insignia>}{t.prioridad === 'alta' && <Insignia tono="aviso">Prioridad alta</Insignia>}</>}
          accion={t.puede_completar && <Boton variante="soft" tamano="sm" icono="check" ocupado={acciones.ocupada === `hecha${t.id}`} disabled={!!acciones.ocupada} aria-label={`Marcar hecha: ${titulo(t)}`} onClick={() => void acciones.hecha(t)}>Hecha</Boton>} />
      ))}</Filas> : <SinFilas icono="circle-check">No tienes tareas para hoy.</SinFilas>}
    </TarjetaMia>
  );
}
