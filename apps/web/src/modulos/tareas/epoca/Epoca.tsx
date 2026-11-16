import { useEffect, useRef, useState } from 'react';
import { CATEGORIAS_TAREA, NOMBRES_CATEGORIA, type Tarea } from '@ecovita/shared';
import { crearEpoca } from './motor';
import type { Manos } from './arrastre';

/**
 * El calendario de Tareas «Época» (basado en Época de Moxen, moxen.cl/recursos): una sola superficie que se acerca y se
 * aleja de Año a Mes, Semana y Día sin cortes (rueda, pellizco, teclado o el selector, cuya pastilla sigue el zoom); las
 * tareas se condensan de bloques a barras y a puntos; las categorías son filtros. Además, el arrastre de la Agenda:
 * mover, estirar y dibujar. Este componente arma la ventana y le pasa las tareas al motor (canvas).
 */
interface Props extends Manos { anio: number; tareas: Tarea[]; nivel?: number; alAnio: (anio: number, mes: number, dia: number) => void; extra?: React.ReactNode }
type Motor = ReturnType<typeof crearEpoca>;
const NIVELES = ['Año', 'Mes', 'Semana', 'Día'];

export function Epoca({ anio, tareas, nivel = 1, alAnio, alAbrir, alCrear, alMover, extra }: Props) {
  const raiz = useRef<HTMLDivElement>(null), lienzo = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null);
  const eti = useRef<HTMLSpanElement>(null), etiA = useRef<HTMLElement>(null), etiB = useRef<HTMLSpanElement>(null), vivo = useRef<HTMLParagraphElement>(null);
  const botones = useRef<(HTMLButtonElement | null)[]>([]);
  const motor = useRef<Motor | null>(null);
  const [cats, setCats] = useState<boolean[]>(() => CATEGORIAS_TAREA.map(() => true));
  // las manos cambian en cada render: el motor siempre llama a las actuales
  const manos = useRef<Manos & { alAnio: Props['alAnio'] }>({ alAbrir, alCrear, alMover, alAnio });
  manos.current = { alAbrir, alCrear, alMover, alAnio };
  const pendiente = useRef<{ m: number; d: number } | null>(null);

  useEffect(() => {
    const m = crearEpoca(
      { raiz: raiz.current!, lienzo: lienzo.current!, cv: cv.current!, eti: eti.current!, etiA: etiA.current!, etiB: etiB.current!, vivo: vivo.current!, botones: botones.current.filter(Boolean) as HTMLElement[] },
      { anio, tareas, nivel, alAbrir: (t, r) => manos.current.alAbrir(t, r), alCrear: (f, h, d) => manos.current.alCrear(f, h, d), alMover: (t, f, h, d) => manos.current.alMover(t, f, h, d),
        alAnio: (y, mes, dia) => { pendiente.current = { m: mes, d: dia }; manos.current.alAnio(y, mes, dia); } },
    );
    motor.current = m;
    return () => { m.destruir(); motor.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { motor.current?.datos(tareas, anio, pendiente.current ?? undefined); pendiente.current = null; }, [tareas, anio]);

  const alternar = (i: number) => { const on = !cats[i]; setCats(cats.map((c, k) => (k === i ? on : c))); motor.current?.filtro(i, on); };
  return (
    <div className="ep" ref={raiz}>
      <header className="ep-cab">
        <div className="ep-titulo" aria-hidden="true"><span className="ep-eti" ref={eti}><b className="ep-eti-a" ref={etiA}>{anio}</b><span className="ep-eti-b" ref={etiB}>Año completo</span></span></div>
        <ul className="ep-leyenda" aria-label="Categorías (pulsa para ocultar o mostrar)">
          {CATEGORIAS_TAREA.map((c, i) => (
            <li key={c}><button type="button" className={`ep-chip ep-c${i}`} aria-pressed={cats[i]} onClick={() => alternar(i)}><i />{NOMBRES_CATEGORIA[c]}</button></li>
          ))}
        </ul>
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
        <p className="ep-pista" id="ep-pista"><span className="ep-pista-l">Rueda o pellizco</span> para acercar o alejar · pulsa un día para bajar · arrastra una tarea para moverla · doble clic para crear</p>
      </footer>
      <p className="ep-oculto" role="status" aria-live="polite" ref={vivo} />
    </div>
  );
}
