import { useEffect, useRef, useState } from 'react';
import type { OpcionesAgenda } from '@ecovita/shared';
import { cn } from '@/lib/utils';
import { Boton } from '@/kit';
import { useScrollSutil } from '@/kit/useScrollSutil';
import { Seleccion } from '@/components/ecognia/Campos';
import { Fecha, Hora } from '@/components/ecognia/CamposTiempo';
import { NotaCampo, SeccionPanel } from '@/components/ecognia/Bloques';
import { disponibilidad, primerHueco, type Slot } from '../api';
import { diaCorto, h12 } from '../util';
import { horario } from './clases';
import type { ErrorCampo, FormCita, Poner } from './estado';

/**
 * «Cuándo» de la cita (columna derecha de la ventana, propuesta B aprobada por Carlos el 2-dic-2026): médico, fecha y hora
 * (campos del kit, hora en 12 h), el motivo de la hora elegida, «Primer hueco libre» con sus otras opciones y los horarios
 * libres del día por mañana y tarde. ag-1c (paridad con el PHP): el motivo dice «Horario disponible», ocupado, fuera de
 * horario, feriado o ausencia del médico; el primer hueco ofrece otra hora del mismo día y la de otro día.
 */
type Opcion = { fecha: string; hora: string };
/** ag-1c: las salas o equipos de los estudios elegidos (los pone el ítem), como «1,4». */
export const recursosDe = (f: FormCita, op: OpcionesAgenda) =>
  [
    ...new Set(
      f.estudios.map((e) => op.estudios.find((o) => o.id === e.item_id)?.recurso_id).filter((x): x is number => !!x),
    ),
  ]
    .sort()
    .join(',');

function motivo(f: FormCita, slots: Slot[] | null, msg: string): { tono: 'ok' | 'aviso'; txt: string } | null {
  if (!f.fecha || !slots) return null;
  if (!slots.length) return msg ? { tono: 'aviso', txt: msg } : null;
  if (!f.hora) return null;
  const s = slots.find((x) => x.hora === f.hora);
  if (s?.disponible) return { tono: 'ok', txt: 'Horario disponible' };
  if (s) return { tono: 'aviso', txt: 'Ese horario ya está ocupado (el médico, la sala o el equipo)' };
  return {
    tono: 'aviso',
    txt: f.medico_id ? 'Fuera del horario de atención o del médico' : 'Fuera del horario de atención',
  };
}

interface Props {
  f: FormCita;
  poner: Poner;
  op: OpcionesAgenda;
  dur: number;
  excluir: number;
  para?: ErrorCampo;
}

export function Horario({ f, poner, op, dur, excluir, para }: Props) {
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [msg, setMsg] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [otras, setOtras] = useState<Opcion[]>([]);
  const recs = recursosDe(f, op);
  useEffect(() => {
    if (!f.fecha) return setSlots(null);
    let vivo = true;
    void disponibilidad(f.fecha, dur, f.medico_id ?? 0, excluir, recs)
      .then((r) => {
        if (vivo) {
          setSlots(r.slots);
          setMsg(r.mensaje);
        }
      })
      .catch(() => vivo && setSlots(null));
    return () => {
      vivo = false;
    };
  }, [f.fecha, f.medico_id, dur, excluir, recs]);
  useEffect(() => setOtras([]), [f.medico_id, dur, recs]); // otro médico u otra duración: las opciones viejas ya no sirven
  const ir = (o: Opcion) => {
    poner('fecha', o.fecha);
    poner('hora', o.hora);
  };
  const primero = async () => {
    setBuscando(true);
    try {
      const r = await primerHueco(f.fecha || op.hoy, dur, f.medico_id ?? 0, excluir, recs);
      if (r.encontrado && r.primero) {
        ir(r.primero);
        setOtras(r.opciones ?? []);
      } else {
        setOtras([]);
        setMsg(r.mensaje ?? 'Sin horarios libres.');
      }
    } finally {
      setBuscando(false);
    }
  };
  const m = motivo(f, slots, msg);
  const medicos = [
    { valor: '0', etiqueta: 'Sin asignar' },
    ...op.medicos.map((x) => ({
      valor: String(x.id),
      etiqueta: `${x.titulo} ${x.nombre} ${x.apellido}${x.especialidad ? ` · ${x.especialidad}` : ''}`,
    })),
  ];
  return (
    <SeccionPanel titulo="Cuándo" icono="calendar-clock" extra={<Duracion f={f} poner={poner} dur={dur} />}>
      <Seleccion
        etiqueta="Médico"
        opciones={medicos}
        valor={String(f.medico_id ?? 0)}
        onCambiar={(v) => poner('medico_id', Number(v) || null)}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Fecha
          etiqueta="Fecha"
          obligatorio
          valor={f.fecha}
          error={para?.('fecha').error}
          onCambiar={(v) => {
            poner('fecha', v);
            para?.('fecha').onCambio();
          }}
        />
        <Hora
          etiqueta="Hora"
          obligatorio
          valor={f.hora}
          error={para?.('hora').error}
          onCambiar={(v) => {
            poner('hora', v);
            para?.('hora').onCambio();
          }}
        />
      </div>
      {m && (
        <NotaCampo tono={m.tono === 'ok' ? 'ok' : 'aviso'} className="-mt-1">
          <span role="status">{m.txt}</span>
        </NotaCampo>
      )}
      <div className="flex flex-col gap-2 rounded-lg border border-dashed border-border bg-card/60 p-2.5">
        <Boton variante="soft" icono="sparkles" ocupado={buscando} onClick={() => void primero()} className="w-full">
          Primer hueco libre
        </Boton>
        {otras.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Otras opciones">
            <span className="text-xs text-muted-foreground">Otras opciones:</span>
            {otras.map((o) => (
              <button
                key={`${o.fecha}${o.hora}`}
                type="button"
                className={horario(f.fecha === o.fecha && f.hora === o.hora)}
                onClick={() => ir(o)}
              >
                {diaCorto(o.fecha)} · {h12(o.hora)}
              </button>
            ))}
          </div>
        )}
      </div>
      {f.fecha && slots && slots.length > 0 && (
        <Libres fecha={f.fecha} slots={slots} hora={f.hora} poner={(h) => poner('hora', h)} />
      )}
    </SeccionPanel>
  );
}

/** Duración de la cita: la calculada por los estudios o la que se escriba (5 a 480 min). */
function Duracion({ f, poner, dur }: { f: FormCita; poner: Poner; dur: number }) {
  return (
    <label className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
      Duración
      <input
        className="h-7 w-14 rounded-md border border-input bg-transparent px-2 text-right text-xs text-foreground tabular-nums shadow-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
        inputMode="numeric"
        placeholder={String(dur)}
        aria-label="Duración en minutos"
        value={f.duracion_manual}
        onChange={(e) => poner('duracion_manual', e.target.value.replace(/\D/g, '').slice(0, 3))}
      />
      min
    </label>
  );
}

/** Horarios libres del día, por mañana y tarde: sin barra nativa, con los bordes que se desvanecen; el elegido a la vista. */
function Libres({
  fecha,
  slots,
  hora,
  poner,
}: {
  fecha: string;
  slots: Slot[];
  hora: string;
  poner: (h: string) => void;
}) {
  const caja = useRef<HTMLDivElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  useScrollSutil(lista, caja, [slots.length]);
  useEffect(() => {
    lista.current
      ?.querySelector<HTMLElement>('.ag-slot.is-on')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [hora, slots.length]);
  const libres = slots.filter((s) => s.disponible);
  const grupos = [
    { titulo: 'Mañana', horas: libres.filter((s) => s.hora < '12:00') },
    { titulo: 'Tarde', horas: libres.filter((s) => s.hora >= '12:00') },
  ].filter((g) => g.horas.length);
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span className="text-xs font-semibold text-muted-foreground">
        {diaCorto(fecha)} · {libres.length} de {slots.length} horarios libres
      </span>
      <div className="relative" ref={caja}>
        <div
          ref={lista}
          role="listbox"
          aria-label="Horarios libres del día"
          className="scroll-oculto flex max-h-56 flex-col gap-3 overflow-y-auto px-0.5 py-1"
        >
          {grupos.map((g) => (
            <div key={g.titulo} role="group" aria-label={g.titulo} className="flex flex-col gap-1.5">
              <span className="text-2xs font-semibold tracking-wider text-muted-foreground uppercase">{g.titulo}</span>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                {g.horas.map((s) => (
                  <button
                    key={s.hora}
                    type="button"
                    role="option"
                    aria-selected={hora === s.hora}
                    className={cn(horario(hora === s.hora), 'whitespace-nowrap')}
                    onClick={() => poner(s.hora)}
                  >
                    {h12(s.hora)}
                  </button>
                ))}
              </div>
            </div>
          ))}
          {!libres.length && <span className="text-xs text-muted-foreground">No quedan horarios libres este día.</span>}
        </div>
      </div>
    </div>
  );
}
