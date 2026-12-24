import { Celda, Fila, Tabla, horaCorta, nf } from '@/kit';

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const COLS = 'minmax(0,1.2fr) minmax(0,0.8fr) minmax(0,1fr) minmax(0,1fr)';

/**
 * «Ver como tabla» del mapa de calor (GRA-007, Carlos aprobó, 24-dic-2026): un día de la semana por fila con su total, su
 * hora pico y las citas a esa hora. Siete filas se leen mejor que la cuadrícula entera de días por horas.
 */
export function TablaCalor({ m }: { m: number[][] }) {
  return (
    <Tabla etiqueta="Citas por día de la semana" cols={COLS} acciones={false}
      cabeceras={['Día', { texto: 'Citas', num: true }, 'Hora pico', { texto: 'A esa hora', num: true }]}>
      {DIAS.map((dia, f) => {
        const fila = m[f] ?? [], total = fila.reduce((a, x) => a + (x ?? 0), 0);
        const pico = fila.reduce((p, x, h) => ((x ?? 0) > (fila[p] ?? 0) ? h : p), 0);
        return (
          <Fila key={dia}>
            <Celda etiqueta="Día">{dia}</Celda>
            <Celda etiqueta="Citas" num>{nf(total)}</Celda>
            <Celda etiqueta="Hora pico">{total ? horaCorta(pico) : '—'}</Celda>
            <Celda etiqueta="A esa hora" num>{total ? nf(fila[pico] ?? 0) : '—'}</Celda>
          </Fila>
        );
      })}
    </Tabla>
  );
}
