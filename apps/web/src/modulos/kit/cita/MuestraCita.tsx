import { Movimiento } from '@/components/ecognia/Movimiento';
import { CampoFecha, CampoHora } from '@/components/ecognia/CamposTiempo';
import { Bloque } from '../primitivas/Bloque';
import { PropuestaA, PropuestaB, PropuestaC } from './Propuestas';
import { LIBRES } from './datos';
import { useState } from 'react';

/**
 * Propuestas de la ventana «Nueva cita» (Carlos, 2-dic-2026), con datos ficticios: tres formas de ordenarla y los campos
 * nuevos de fecha y hora (12 h) que reemplazan los del navegador. Ninguna está conectada a la Agenda todavía.
 */
export default function MuestraCita() {
  const [fecha, setFecha] = useState('');
  const [nac, setNac] = useState('1990-05-14');
  const [hora, setHora] = useState('');
  return (
    <Movimiento>
      <div className="mt-4 grid gap-6">
        <Bloque
          titulo="Fecha y hora"
          origen="components/ecognia/CamposTiempo"
          nota="Calendario de shadcn en español y hora en 12 h (hora, minutos y a. m./p. m.), con los horarios libres arriba. Se ven bien en claro y oscuro."
          nueva={
            <div className="grid gap-3 sm:grid-cols-3">
              <CampoFecha etiqueta="Fecha" obligatorio valor={fecha} onCambiar={setFecha} />
              <CampoHora etiqueta="Hora" obligatorio valor={hora} onCambiar={setHora} libres={LIBRES} />
              <CampoFecha etiqueta="Nacimiento" nacimiento valor={nac} onCambiar={setNac} />
            </div>
          }
          vieja={
            <div className="grid gap-3 sm:grid-cols-2">
              <input type="date" className="ck-input" aria-label="Fecha (navegador)" />
              <input type="time" className="ck-input" aria-label="Hora (navegador)" />
            </div>
          }
        />
        <Titulo
          letra="A"
          nombre="Una columna ordenada"
          nota="Como la de hoy, más limpia: lo común arriba y seguro, repetir y avisos plegados."
        />
        <PropuestaA />
        <Titulo
          letra="B"
          nombre="Agenda al lado"
          nota="El calendario y los horarios siempre a la vista a la derecha, con el resumen. En el celular baja debajo."
        />
        <PropuestaB />
        <Titulo
          letra="C"
          nombre="Por pasos"
          nota="Paciente → Cuándo → Estudios → Confirmar. Una cosa a la vez; cómoda en el celular."
        />
        <PropuestaC />
      </div>
    </Movimiento>
  );
}

function Titulo({ letra, nombre, nota }: { letra: string; nombre: string; nota: string }) {
  return (
    <div className="mt-2 flex items-start gap-3" data-propuesta={letra}>
      <span className="grid size-8 flex-none place-items-center rounded-full bg-degradado font-bold text-primary-foreground">
        {letra}
      </span>
      <div>
        <h2 className="m-0 text-lg font-semibold">
          Propuesta {letra} · {nombre}
        </h2>
        <p className="m-0 text-sm text-muted-foreground">{nota}</p>
      </div>
    </div>
  );
}
