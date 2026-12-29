import type { PanelRecepcion } from '@ecovita/shared';
import { nf } from '@/kit';
import { BarrasSeries, TarjetaGrafica } from '@/kit/graficas';

/** La recepcionista en 30 días, día por día (tanda L de la auditoría de la Agenda): preguntas, reservas y llamadas pedidas. */
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const corto = (d: string) => `${Number(d.slice(8, 10))} ${MES[Number(d.slice(5, 7)) - 1]}`;

export function GraficaRecepcion({ serie }: { serie: PanelRecepcion['serie'] }) {
  if (!serie.some((s) => s.preguntas + s.reservas + s.llamadas > 0)) return null;
  return (
    <TarjetaGrafica clave="recepcion:30dias" titulo="Lo que atendió cada día" sub="Últimos 30 días" icono="chart-column">
      {(vista, giro) => (
        <BarrasSeries apilado vista={vista} giro={giro} etiqueta="Lo que atendió la recepcionista cada día" etiquetaPico="Día con más" formato={nf}
          etiquetas={serie.map((s) => corto(s.dia))}
          series={[{ nombre: 'Preguntas', valores: serie.map((s) => s.preguntas) }, { nombre: 'Reservas', valores: serie.map((s) => s.reservas) },
            { nombre: 'Pidieron llamada', valores: serie.map((s) => s.llamadas) }]} />
      )}
    </TarjetaGrafica>
  );
}
