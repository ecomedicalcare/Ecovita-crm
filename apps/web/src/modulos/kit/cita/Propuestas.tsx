import { useState } from 'react';
import { Boton, Icono } from '@/kit';
import { cn } from '@/lib/utils';
import { Lista } from '@/components/ecognia/Campos';
import { CampoFecha, CampoHora, fechaLegible, hora12 } from '@/components/ecognia/CamposTiempo';
import { Calendario } from '@/components/ecognia/Calendario';
import { NotaCampo, SeccionPanel } from '@/components/ecognia/Bloques';
import { Estudios, Horarios, MasOpciones, Paciente, Resumen, Total, Ventana } from './Comun';
import { LIBRES, MEDICOS } from './datos';

const HOY = new Date();
const hoyTxt = `${HOY.getFullYear()}-${String(HOY.getMonth() + 1).padStart(2, '0')}-${String(HOY.getDate()).padStart(2, '0')}`;

function useCita() {
  const [fecha, setFecha] = useState(hoyTxt);
  const [hora, setHora] = useState('16:30');
  const [medico, setMedico] = useState('1');
  return { fecha, setFecha, hora, setHora, medico, setMedico, sub: `${fechaLegible(fecha)} · ${hora12(hora)}` };
}

/** A · Una columna ordenada: paciente, cuándo y estudios; lo demás plegado. Es la más parecida a la de hoy. */
export function PropuestaA() {
  const c = useCita();
  return (
    <Ventana subtitulo={c.sub}>
      <Paciente />
      <SeccionPanel
        titulo="Cuándo"
        icono="calendar-clock"
        extra={<span className="text-xs font-semibold tabular-nums">50 min</span>}
      >
        <div className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <CampoFecha etiqueta="Fecha" obligatorio valor={c.fecha} onCambiar={c.setFecha} />
            <CampoHora etiqueta="Hora" obligatorio valor={c.hora} onCambiar={c.setHora} libres={LIBRES} />
            <Lista etiqueta="Médico" opciones={MEDICOS} valor={c.medico} onCambiar={c.setMedico} />
          </div>
          <NotaCampo tono="ok">Horario disponible</NotaCampo>
          <Horarios hora={c.hora} poner={c.setHora} />
        </div>
      </SeccionPanel>
      <Estudios />
      <MasOpciones />
    </Ventana>
  );
}

/** B · Agenda al lado: el calendario y los horarios siempre a la vista a la derecha, con el resumen debajo. */
export function PropuestaB() {
  const c = useCita();
  return (
    <Ventana subtitulo={c.sub}>
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-3">
          <Paciente compacto />
          <Estudios />
          <MasOpciones />
        </div>
        <aside className="flex min-w-0 flex-col gap-4 rounded-2xl bg-muted/50 p-4 lg:col-span-2">
          <Lista etiqueta="Médico" opciones={MEDICOS} valor={c.medico} onCambiar={c.setMedico} />
          <Calendario
            valor={new Date(`${c.fecha}T12:00:00`)}
            onCambiar={(d) =>
              d &&
              c.setFecha(
                `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
              )
            }
            className="w-full"
          />
          <Horarios hora={c.hora} poner={c.setHora} />
          <div className="rounded-xl border border-border bg-card px-3 py-1">
            <Resumen fecha={c.fecha} hora={c.hora} medico={c.medico} />
          </div>
        </aside>
      </div>
    </Ventana>
  );
}

const PASOS = [
  { titulo: 'Paciente', icono: 'user' },
  { titulo: 'Cuándo', icono: 'calendar-clock' },
  { titulo: 'Estudios', icono: 'clipboard-list' },
  { titulo: 'Confirmar', icono: 'check' },
];

/** C · Por pasos: una cosa a la vez, con el avance arriba y el resumen al confirmar. Ideal en el celular. */
export function PropuestaC() {
  const c = useCita();
  const [paso, setPaso] = useState(1);
  return (
    <Ventana
      subtitulo={`Paso ${paso + 1} de ${PASOS.length} · ${PASOS[paso]!.titulo}`}
      pie={
        <div className="flex items-center gap-3">
          <Boton variante="ghost" icono="chevron-left" disabled={paso === 0} onClick={() => setPaso((p) => p - 1)}>
            Atrás
          </Boton>
          {paso < PASOS.length - 1 && (
            <Boton variante="soft" icono="chevron-right" onClick={() => setPaso((p) => p + 1)}>
              Siguiente
            </Boton>
          )}
          <span className="max-sm:hidden">
            <Total />
          </span>
        </div>
      }
    >
      <ol className="m-0 grid list-none grid-cols-4 gap-2 p-0" aria-label="Pasos">
        {PASOS.map((p, i) => (
          <li key={p.titulo}>
            <button
              type="button"
              aria-current={i === paso ? 'step' : undefined}
              onClick={() => setPaso(i)}
              className={cn(
                'flex w-full cursor-pointer flex-col items-center gap-1.5 text-xs font-semibold',
                i === paso ? 'text-foreground' : 'text-muted-foreground',
              )}
            >
              <span
                className={cn(
                  'grid size-8 place-items-center rounded-full border border-border bg-card [&_svg]:size-4',
                  i < paso && 'bg-muted text-foreground',
                  i === paso && 'border-transparent bg-degradado text-primary-foreground shadow-boton',
                )}
              >
                <Icono n={i < paso ? 'check' : p.icono} />
              </span>
              <span className="max-sm:hidden">{p.titulo}</span>
            </button>
          </li>
        ))}
      </ol>
      {paso === 0 && <Paciente />}
      {paso === 1 && (
        <SeccionPanel titulo="Cuándo" icono="calendar-clock">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-3">
              <Lista etiqueta="Médico" opciones={MEDICOS} valor={c.medico} onCambiar={c.setMedico} />
              <Calendario
                valor={new Date(`${c.fecha}T12:00:00`)}
                onCambiar={(d) =>
                  d &&
                  c.setFecha(
                    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
                  )
                }
                className="w-full"
              />
            </div>
            <Horarios hora={c.hora} poner={c.setHora} />
          </div>
        </SeccionPanel>
      )}
      {paso === 2 && <Estudios />}
      {paso === 3 && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <SeccionPanel titulo="Resumen" icono="receipt">
            <Resumen fecha={c.fecha} hora={c.hora} medico={c.medico} />
          </SeccionPanel>
          <MasOpciones />
        </div>
      )}
    </Ventana>
  );
}
