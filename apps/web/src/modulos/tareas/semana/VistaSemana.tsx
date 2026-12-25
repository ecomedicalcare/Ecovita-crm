import { useEffect, useRef } from 'react';
import { CATEGORIAS_TAREA, type Tarea } from '@ecovita/shared';
import { useDesvanecer } from '@/kit';
import { crearSemana, type Semana } from './motor';
import type { Manos } from './tipos';

/**
 * Día y Semana del calendario de Tareas: el motor de Moxen (motor.ts) dentro de su caja. Se crea una vez por vista (1 o 7
 * columnas) y después solo recibe tareas nuevas, filtros de categoría y saltos de período; no se vuelve a pintar entero.
 */
interface Props {
  ndias: 1 | 7; inicio: number; tareas: Tarea[]; cats: boolean[]; manos: Manos;
  alPeriodo: (inicio: number) => void; alMotor: (m: Semana | null) => void;
}

export function VistaSemana({ ndias, inicio, tareas, cats, manos, alPeriodo, alMotor }: Props) {
  const raiz = useRef<HTMLDivElement>(null), horas = useRef<HTMLDivElement>(null), vp = useRef<HTMLDivElement>(null), vivo = useRef<HTMLParagraphElement>(null);
  const motor = useRef<Semana | null>(null);
  useDesvanecer(vp);
  // las manos y el aviso de período cambian en cada render: el motor siempre llama a los actuales
  const actual = useRef({ manos, alPeriodo });
  actual.current = { manos, alPeriodo };

  useEffect(() => {
    const m = crearSemana({ raiz: raiz.current!, viewport: vp.current!, horas: horas.current!, vivo: vivo.current! }, {
      ndias, abre: 7, cierra: 21, paso: 15, minimo: 15,
      manos: {
        alAbrir: (t, r) => actual.current.manos.alAbrir(t, r), alCrear: (f, h, d) => actual.current.manos.alCrear(f, h, d),
        alCrearRapido: (f, h, d, t, c) => actual.current.manos.alCrearRapido(f, h, d, t, c),
        alMover: (t, f, h, d) => actual.current.manos.alMover(t, f, h, d), alAccion: (t, a) => actual.current.manos.alAccion(t, a),
      },
      alPeriodo: (i) => actual.current.alPeriodo(i),
    }, tareas, inicio);
    motor.current = m; alMotor(m);
    CATEGORIAS_TAREA.forEach((c, i) => { if (!cats[i]) m.filtro(c, false); });
    return () => { m.destruir(); motor.current = null; alMotor(null); };
  }, [ndias]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { motor.current?.datos(tareas); }, [tareas]);
  useEffect(() => { CATEGORIAS_TAREA.forEach((c, i) => motor.current?.filtro(c, cats[i] !== false)); }, [cats]);
  // la cabecera de React pidió otro período (Mes → Día, Año → Semana…): salto sin deslizar
  useEffect(() => { const m = motor.current; if (m && m.inicio() !== inicio) m.irA(inicio); }, [inicio]);

  return (
    <div ref={raiz} className="sm-raiz sm-cal sm-semana sm-tarjetas sm-efectos" data-n={ndias}>
      <div ref={horas} className="sm-horas" aria-hidden="true" />
      {/* M6: el calendario se desplaza con el teclado (flechas) al enfocarlo */}
      <div ref={vp} className="sm-viewport" tabIndex={0} role="region" aria-label="Calendario de tareas" />
      <p ref={vivo} className="sm-oculto" aria-live="polite" />
    </div>
  );
}
