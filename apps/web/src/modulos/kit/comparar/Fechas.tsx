import { useState } from 'react';
import { es } from 'react-day-picker/locale';
import { Bar, BarChart, CartesianGrid, XAxis } from 'recharts';
import { Calendar } from '@/components/ui/calendar';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { Bloque } from '../primitivas/Bloque';

const CITAS = [
  { dia: 'Lun', citas: 18, anterior: 14 },
  { dia: 'Mar', citas: 22, anterior: 19 },
  { dia: 'Mié', citas: 15, anterior: 17 },
  { dia: 'Jue', citas: 27, anterior: 21 },
  { dia: 'Vie', citas: 24, anterior: 20 },
  { dia: 'Sáb', citas: 9, anterior: 11 },
];
// Colores de la paleta: el acento (cambia con Personalizar) y un gris para el período anterior
const CONFIG = {
  citas: { label: 'Esta semana', color: 'var(--ck-acc)' },
  anterior: { label: 'Semana anterior', color: 'var(--ck-muted)' },
} satisfies ChartConfig;

/** Fechas y gráficas: calendario en español y gráfica de barras de shadcn (Recharts). */
export function Fechas() {
  const [dia, setDia] = useState<Date | undefined>(new Date());
  return (
    <>
      <Bloque
        titulo="Calendario (calendar)"
        nota="Mes en español, con teclado. Sirve para elegir fecha o rango (citas, reportes). Hoy el CRM usa el selector de fecha del navegador."
        nueva={<Calendar mode="single" selected={dia} onSelect={setDia} locale={es} className="w-fit rounded-xl border border-border" />}
        vieja={
          <label className="ck-field">
            <span className="ck-label">Fecha</span>
            <input type="date" className="ck-input" defaultValue={new Date().toISOString().slice(0, 10)} />
          </label>
        }
      />
      <Bloque
        titulo="Gráfica de barras (chart · Recharts)"
        nota="La de shadcn usa Recharts y toma los colores de los tokens. Las del kit (pestaña «Gráficas 2D · 3D») usan Chart.js y además tienen la vista 3D y la burbuja de estado que pide la regla del CRM."
        nueva={
          <ChartContainer config={CONFIG} className="h-56 w-full">
            <BarChart data={CITAS} accessibilityLayer>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="dia" tickLine={false} axisLine={false} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="anterior" fill="var(--color-anterior)" radius={4} />
              <Bar dataKey="citas" fill="var(--color-citas)" radius={4} />
            </BarChart>
          </ChartContainer>
        }
      />
    </>
  );
}
