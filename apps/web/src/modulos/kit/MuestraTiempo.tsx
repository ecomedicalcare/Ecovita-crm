import { useState } from 'react';
import { Movimiento } from '@/components/ecognia/Movimiento';
import { CampoFecha, CampoHora } from '@/components/ecognia/CamposTiempo';
import { Bloque } from './primitivas/Bloque';

/** Horarios libres de ejemplo (ficticios) para la hora. */
const LIBRES = ['08:00', '08:30', '09:00', '10:30', '11:00', '14:00', '14:30', '15:30', '16:30', '17:00'];

/**
 * Fecha y hora del kit (Carlos, 2-dic-2026): reemplazan los selectores del navegador. Ya están en la ventana «Nueva cita»
 * de la Agenda (propuesta B aprobada); aquí se ven sueltos, con la fecha de nacimiento y los horarios libres.
 */
export default function MuestraTiempo() {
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
      </div>
    </Movimiento>
  );
}
