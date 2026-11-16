import { useEffect, useRef } from 'react';
import type { Tarea } from '@ecovita/shared';
import { crearEpoca } from './motor';
import type { Manos } from './arrastre';

/**
 * El calendario de Tareas «Época» (basado en Época de Moxen, moxen.cl/recursos): una sola superficie que se acerca y se
 * aleja de Año a Mes, Semana y Día sin cortes (rueda, pellizco, teclado o el selector, cuya pastilla sigue el zoom); las
 * tareas se condensan de bloques a barras y a puntos; las categorías son filtros. Además, el arrastre de la Agenda:
 * mover, estirar y dibujar. Este componente arma la ventana y le pasa las tareas al motor (canvas).
 */
export type Motor = ReturnType<typeof crearEpoca>;
interface Props extends Manos { anio: number; tareas: Tarea[]; nivel?: number; cats: boolean[]; alAnio: (anio: number, mes: number, dia: number) => void; alMotor?: (m: Motor | null) => void; extra?: React.ReactNode }
const NIVELES = ['Año', 'Mes', 'Semana', 'Día'];

export function Epoca({ anio, tareas, nivel = 1, cats, alAnio, alAbrir, alCrear, alMover, alAccion, alMotor, extra }: Props) {
  const raiz = useRef<HTMLDivElement>(null), lienzo = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null);
  const eti = useRef<HTMLSpanElement>(null), etiA = useRef<HTMLElement>(null), etiB = useRef<HTMLSpanElement>(null), vivo = useRef<HTMLParagraphElement>(null);
  const botones = useRef<(HTMLButtonElement | null)[]>([]);
  const motor = useRef<Motor | null>(null);
  // las manos cambian en cada render: el motor siempre llama a las actuales
  const manos = useRef<Manos & { alAnio: Props['alAnio'] }>({ alAbrir, alCrear, alMover, alAccion, alAnio });
  manos.current = { alAbrir, alCrear, alMover, alAccion, alAnio };
  const pendiente = useRef<{ m: number; d: number } | null>(null);

  useEffect(() => {
    const m = crearEpoca(
      { raiz: raiz.current!, lienzo: lienzo.current!, cv: cv.current!, eti: eti.current!, etiA: etiA.current!, etiB: etiB.current!, vivo: vivo.current!, botones: botones.current.filter(Boolean) as HTMLElement[] },
      { anio, tareas, nivel, alAbrir: (t, r) => manos.current.alAbrir(t, r), alCrear: (f, h, d, p) => manos.current.alCrear(f, h, d, p), alMover: (t, f, h, d) => manos.current.alMover(t, f, h, d),
        alAccion: (t, a) => manos.current.alAccion(t, a),
        alAnio: (y, mes, dia) => { pendiente.current = { m: mes, d: dia }; manos.current.alAnio(y, mes, dia); } },
    );
    motor.current = m; alMotor?.(m);
    return () => { m.destruir(); motor.current = null; alMotor?.(null); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { motor.current?.datos(tareas, anio, pendiente.current ?? undefined); pendiente.current = null; }, [tareas, anio]);
  useEffect(() => { cats.forEach((on, i) => motor.current?.filtro(i, on)); }, [cats]);
  return (
    <div className="ep" ref={raiz}>
      <header className="ep-cab">
        <div className="ep-titulo" aria-hidden="true"><span className="ep-eti" ref={eti}><b className="ep-eti-a" ref={etiA}>{anio}</b><span className="ep-eti-b" ref={etiB}>Año completo</span></span></div>
        <div className="ep-controles">
          {extra}
          <div className="ep-vista" role="radiogroup" aria-label="Escala de tiempo">
            <i className="ep-pastilla" aria-hidden="true" />
            {NIVELES.map((n, i) => (
              <button key={n} ref={(el) => { botones.current[i] = el; }} type="button" role="radio" aria-checked={i === nivel} tabIndex={i === nivel ? 0 : -1}
                onClick={() => motor.current?.nivel(i)} onKeyDown={(e) => {
                  const j = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? Math.min(3, i + 1) : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? Math.max(0, i - 1) : -1;
                  if (j >= 0) { e.preventDefault(); motor.current?.nivel(j); botones.current[j]?.focus(); }
                }}>{n}</button>
            ))}
          </div>
          <div className="ep-nav">
            <button type="button" className="ep-nav-b" aria-label="Anterior" onClick={() => motor.current?.anterior()}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3.2 5.2 8l4.8 4.8" /></svg></button>
            <button type="button" className="ep-nav-hoy" onClick={() => motor.current?.hoy()}>Hoy</button>
            <button type="button" className="ep-nav-b" aria-label="Siguiente" onClick={() => motor.current?.siguiente()}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.2 10.8 8 6 12.8" /></svg></button>
          </div>
        </div>
      </header>
      <div className="ep-lienzo" ref={lienzo}>
        <canvas className="ep-canvas" ref={cv} tabIndex={0} role="application" aria-roledescription="calendario de tareas" aria-describedby="ep-pista"
          aria-label="Calendario de tareas. Flechas para moverte por los días, Intro o más para acercar, Escape o menos para alejar." />
      </div>
      <footer className="ep-pie">
        <p className="ep-pista" id="ep-pista"><span className="ep-pista-l">Rueda o pellizco</span> para acercar o alejar · pulsa un día para bajar · clic en un hueco para crear · arrastra para mover, estirar o dibujar</p>
      </footer>
      <p className="ep-oculto" role="status" aria-live="polite" ref={vivo} />
    </div>
  );
}
