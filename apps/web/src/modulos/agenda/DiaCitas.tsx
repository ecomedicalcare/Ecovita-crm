import type { CitaAgenda } from '@ecovita/shared';
import { Boton, Icono, Modal, nf } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { cn } from '@/lib/utils';
import * as api from './api';
import { TotalesDia } from './TotalesDia';
import { medicosDe, type MarcaMedico } from './vistas/Bloque';
import { colorDe, diaLargo, dinero, estudiosTxt, h12, nombreEstado, vis } from './util';

/**
 * Ventana con todas las citas de un día (Carlos, 2-dic-2026): se abre al tocar el día en Semana, Mes y Año. Cada cita
 * es una tarjeta (hora, estado, paciente, estudios, médico y monto); arriba, cuántas son, el total general y lo
 * facturado. Tocar una tarjeta abre su detalle; «Abrir el día» lleva a la vista Día.
 */
interface Props {
  fecha: string | null; filtros: api.FiltrosAgenda; marcas?: Map<number, MarcaMedico>;
  onCerrar: () => void; abrirCita: (c: CitaAgenda) => void; irDia: (f: string) => void;
}

const TARJETA =
  'flex min-w-0 cursor-pointer flex-col gap-1 rounded-xl border border-l-3 border-border border-l-k bg-card p-3 text-left text-foreground shadow-xs transition duration-200 ease-rebote hover:-translate-y-px hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

export function DiaCitas({ fecha, filtros, marcas, onCerrar, abrirCita, irDia }: Props) {
  const f = fecha ?? '';
  const clave = api.claveEventos('day', f, filtros);
  const ev = useConsulta(clave, () => api.eventos(clave), { activa: !!fecha });
  const citas = [...(ev.datos?.citas ?? [])].filter((c) => c.fecha.slice(0, 10) === f).sort((a, b) => (a.hora ?? '99').localeCompare(b.hora ?? '99'));
  const pie = (
    <>
      <Boton variante="ghost" onClick={onCerrar}>Cerrar</Boton>
      <Boton variante="primary" icono="calendar-clock" onClick={() => { onCerrar(); irDia(f); }}>Abrir el día</Boton>
    </>
  );
  return (
    <Modal abierto={!!fecha} onCerrar={onCerrar} titulo={fecha ? diaLargo(fecha) : ''} subtitulo={ev.datos ? `${nf(citas.length)} cita${citas.length === 1 ? '' : 's'}` : 'Cargando…'} icono="calendar-days" tamano="lg" pie={pie}>
      {!ev.datos ? (
        ev.error ? <p className="hc-err" role="alert">{ev.error}</p> : <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
      ) : !citas.length ? (
        <p className="my-6 text-center text-sm text-muted-foreground">No hay citas este día.</p>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center rounded-xl border border-border bg-muted/40 px-3 py-2">
            <TotalesDia citas={citas} desde={f} hasta={f} etiqueta="del día" general />
          </div>
          <ul className="m-0 grid list-none grid-cols-1 gap-2.5 p-0 sm:grid-cols-2">
            {citas.map((c) => <li key={c.id} className="min-w-0"><Tarjeta c={c} marcas={marcas} abrir={() => { onCerrar(); abrirCita(c); }} /></li>)}
          </ul>
        </div>
      )}
    </Modal>
  );
}

function Tarjeta({ c, marcas, abrir }: { c: CitaAgenda; marcas?: Map<number, MarcaMedico>; abrir: () => void }) {
  const meds = medicosDe(c, marcas);
  const fuera = ['cancelada', 'no_show'].includes(vis(c));
  return (
    <button type="button" className={cn(TARJETA, 'w-full', fuera && 'opacity-70')} style={{ ['--k' as string]: colorDe(c) }} onClick={abrir}>
      <span className="flex items-center justify-between gap-2">
        <b className="text-sm tabular-nums">{c.hora ? h12(c.hora) : 'Sin hora'}</b>
        <span className="inline-flex items-center gap-1 rounded-full bg-k/13 px-2 py-0.5 text-2xs font-bold whitespace-nowrap text-k-tinta before:size-1.75 before:rounded-full before:bg-k">{nombreEstado(c)}</span>
      </span>
      <span className="flex min-w-0 items-center gap-1 truncate font-semibold">{c.urgente && <Icono n="siren" />}{c.nombre}</span>
      <span className="line-clamp-2 text-xs text-muted-foreground">{estudiosTxt(c)}</span>
      <span className="mt-1 flex items-end justify-between gap-2 border-t border-border/70 pt-1.5 text-xs">
        <span className="min-w-0 truncate text-muted-foreground">{meds.length ? meds.map((m) => m.nombre).join(', ') : 'Sin médico asignado'}</span>
        <span className="flex flex-none flex-col items-end leading-tight">
          <b className="tabular-nums">{c.costo_final ? dinero(c.costo_final) : '—'}</b>
          {!!c.costo_final && <small className={c.pagado ? 'text-ok' : 'text-aviso'}>{c.pagado ? (c.metodo_pago_nombre ?? 'Cobrada') : 'Por cobrar'}</small>}
        </span>
      </span>
    </button>
  );
}
