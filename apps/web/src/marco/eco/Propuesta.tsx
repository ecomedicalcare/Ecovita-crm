import { useEffect, useRef } from 'react';
import type { AccionEco, ElegirEco, PropuestaEco } from '@ecovita/shared';
import { Boton } from '@/kit';
import type { Turno, useEco } from './useEco';

const TOQUE = 'pointer-coarse:min-h-12';

/** Varias tareas o citas parecidas: se elige una y Eco la propone. */
export function Elegir({ lista, onElegir }: { lista: ElegirEco[]; onElegir: (e: ElegirEco) => void }) {
  return (
    <ul aria-label="Elige una" className="m-0 flex list-none flex-col items-start gap-2 p-0">
      {lista.map((e) => <li key={e.txt} className="max-w-full"><Boton tamano="sm" className="h-auto min-h-10 max-w-full py-2 text-left whitespace-normal pointer-coarse:min-h-12" onClick={() => onElegir(e)}>{e.txt}</Boton></li>)}
    </ul>
  );
}

/**
 * eco-6 · Lo que Eco haría, a la vista antes de hacerlo. Nada cambia hasta «Sí, hazlo» (tocado o escrito); después queda
 * dicho qué se hizo, con su «Deshacer».
 */
export function Propuesta({ t, p, eco, onAccion }: { t: Turno; p: PropuestaEco; eco: ReturnType<typeof useEco>; onAccion: (a: AccionEco) => void }) {
  const fin = useRef<HTMLParagraphElement>(null), toco = useRef(false), { hecho } = t;
  // El botón que tenía el foco ya no está: pasa a lo que se hizo
  useEffect(() => { if (toco.current && hecho) fin.current?.focus({ preventScroll: true }); toco.current = false; }, [hecho]);
  const tocar = (f: (t: Turno) => void) => { toco.current = true; f(t); };
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 rounded-md bg-muted p-4">
        <p className="m-0 font-medium">{p.titulo}</p>
        <dl className="m-0 flex flex-col gap-2">
          {p.filas.map((f) => <div key={f.txt} className="flex flex-wrap gap-x-4"><dt className="w-24 flex-none text-muted-foreground">{f.txt}</dt><dd className="m-0 min-w-32 flex-1 break-words">{f.valor}</dd></div>)}
        </dl>
      </div>
      {t.falla && <p role="alert" className="m-0 text-destructive">{t.falla}</p>}
      {hecho && <p ref={fin} tabIndex={-1} role="status" className="m-0 font-medium outline-none">{hecho.texto}</p>}
      {hecho && (hecho.accion || hecho.deshacer) && (
        <div className="flex flex-wrap gap-2">
          {hecho.accion && <Boton variante="soft" tamano="sm" icono="arrow-right" className={TOQUE} onClick={() => onAccion(hecho.accion!)}>{hecho.accion.txt}</Boton>}
          {hecho.deshacer && <Boton variante="ghost" tamano="sm" icono="rotate-ccw" className={TOQUE} ocupado={t.haciendo} onClick={() => tocar(eco.deshacer)}>Deshacer</Boton>}
        </div>
      )}
      {!hecho && (eco.turnos.at(-1)?.id === t.id || t.haciendo ? (
        <div className="flex flex-wrap gap-2">
          <Boton variante="primary" tamano="sm" icono="check" className={TOQUE} ocupado={t.haciendo} onClick={() => tocar(eco.hazlo)}>Sí, hazlo</Boton>
          <Boton variante="ghost" tamano="sm" className={TOQUE} disabled={t.haciendo} onClick={() => tocar(eco.dejalo)}>No, déjalo</Boton>
        </div>
      ) : <p className="m-0 text-muted-foreground">No lo hice. Si todavía lo quieres, pídemelo otra vez.</p>)}
    </div>
  );
}
