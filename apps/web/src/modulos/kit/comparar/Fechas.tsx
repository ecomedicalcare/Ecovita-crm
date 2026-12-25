import { useState } from 'react';
import { es } from 'react-day-picker/locale';
import { Calendar } from '@/components/ui/calendar';
import { Bloque } from '../primitivas/Bloque';

/** Fechas: calendario en español. Las gráficas del CRM son solo de Chart.js y del kit (pestaña «Gráficas 2D · 3D»; ui-5 quitó Recharts). */
export function Fechas() {
  const [dia, setDia] = useState<Date | undefined>(new Date());
  return (
    <>
      <Bloque
        titulo="Calendario (calendar)"
        nota="Mes en español, con teclado. Sirve para elegir fecha o rango (citas, reportes). Hoy se usa el selector de fecha del navegador."
        nueva={<Calendar mode="single" selected={dia} onSelect={setDia} locale={es} className="w-fit rounded-lg border border-border" />}
        vieja={
          <label className="ck-field">
            <span className="ck-label">Fecha</span>
            <input type="date" className="ck-input" defaultValue={new Date().toISOString().slice(0, 10)} />
          </label>
        }
      />
    </>
  );
}
