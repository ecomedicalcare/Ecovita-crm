import type { AccionEco, TemaEco } from '@ecovita/shared';
import { Boton, Icono } from '@/kit';
import { Escrito, iconoAccion } from './Dicho';
import { nombreEco } from './identidad';
import { Elegir, Propuesta } from './Propuesta';
import { RespuestaIa } from './RespuestaIa';
import type { Turno, useEco } from './useEco';

const BURBUJA = 'min-w-0 rounded-lg text-sm break-words';
/** Botón de tema: puede ocupar varias líneas (nada se corta) y crece a 48 px en táctil. */
const TEMA = 'h-auto min-h-10 max-w-full py-2 text-left whitespace-normal pointer-coarse:min-h-12';


/** `enLinea`: en una sola fila que se desliza en el celular, para no quitarle alto a la esfera. */
export function Temas({ temas, etiqueta, enLinea, onTocar, onTodas }: { temas: TemaEco[]; etiqueta: string; enLinea?: boolean; onTocar: (t: TemaEco) => void; /** eco-17 · Un botón más, el primero: la lista completa. */ onTodas?: () => void }) {
  return (
    <ul aria-label={etiqueta} className={`flex list-none gap-2 ${enLinea ? '-m-1 overflow-x-auto p-1 scroll-oculto md:flex-wrap md:justify-center' : 'm-0 flex-wrap p-0'}`}>
      {onTodas && <li className="flex-none"><Boton tamano="sm" icono="list-checks" className={TEMA} onClick={onTodas}>Todas las preguntas</Boton></li>}
      {temas.map((t) => (
        <li key={t.id} className={enLinea ? 'flex-none' : 'max-w-full'}>
          <Boton tamano="sm" className={TEMA} onClick={() => onTocar(t)}>{t.titulo}</Boton>
        </li>
      ))}
    </ul>
  );
}

export function Pensando() {
  return (
    <div role="status" aria-label={`${nombreEco()} está buscando`} className="flex gap-2 self-start rounded-lg bg-muted p-4">
      {[0, 1, 2].map((i) => <i key={i} className="size-2 animate-pulse rounded-full bg-muted-foreground motion-reduce:animate-none" />)}
    </div>
  );
}

/** eco-18 · Lo que Eco fue haciendo para contestar: se ve que pensó, y qué buscó. */
function Hice({ lista }: { lista: string[] }) {
  return (
    <ul aria-label="Lo que hice" className="m-0 flex list-none flex-col gap-2 p-0 text-muted-foreground">
      {lista.map((x) => <li key={x} className="flex items-start gap-2"><Icono n="check" className="mt-1 size-4 flex-none text-menta" /><span className="min-w-0 leading-6">{x}</span></li>)}
    </ul>
  );
}

function Opinion({ t, onOpinar }: { t: Turno; onOpinar: (s: boolean) => void }) {
  if (t.opinion !== null) return <p role="status" className="m-0 text-xs text-muted-foreground">{t.opinion ? 'Gracias por avisar.' : 'Gracias. Lo revisará quien administra Ecognia.'}</p>;
  return (
    <div role="group" aria-label="¿Te sirvió esta respuesta?" className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      <span>¿Te sirvió?</span>
      <Boton variante="ghost" tamano="sm" className="pointer-coarse:min-h-12 pointer-coarse:min-w-12" onClick={() => onOpinar(true)}>Sí</Boton>
      <Boton variante="ghost" tamano="sm" className="pointer-coarse:min-h-12 pointer-coarse:min-w-12" onClick={() => onOpinar(false)}>No</Boton>
    </div>
  );
}

interface P { t: Turno; eco: ReturnType<typeof useEco>; onTocar: (x: TemaEco) => void; onAccion: (a: AccionEco) => void; onOpinar: (s: boolean) => void; onReintentar: () => void; /** Esta persona puede usar la IA de pago. */ ia: boolean; /** eco-17 · Cuántas palabras lleva dichas, mientras la lee. */ dichas?: number }

/** Un turno: la pregunta a la derecha y la respuesta a lo ancho, con sus pasos, a dónde ir y lo que se parece. */
export function Mensaje({ t, eco, ia, onTocar, onAccion, onOpinar, onReintentar, dichas }: P) {
  const r = t.respuesta, ofrecerIa = ia && !!r && !r.ia && !t.aIa && !!t.escrita && !r.propuesta && !r.elegir?.length && (r.resultado === 'no_entendida' || r.resultado === 'opciones' || t.opinion === false);
  const texto = r?.texto && !t.hecho && r.ia !== 'texto' ? <p className="m-0 whitespace-pre-line"><Escrito t={r.texto} hasta={dichas ?? Infinity} /></p> : null;
  return (
    <li className="flex min-w-0 scroll-mt-4 flex-col gap-4" data-turno={t.id}>
      <p className={`${BURBUJA} m-0 max-w-11/12 self-end bg-primary p-4 whitespace-pre-line text-primary-foreground`}><span className="sr-only">Preguntaste: </span>{t.pregunta}</p>
      {!r && !t.error && <Pensando />}
      {t.error && (
        <div role="alert" className={`${BURBUJA} flex flex-col items-start gap-4 border border-border bg-card p-6 max-sm:p-4`}>
          <p className="m-0">{t.error}</p>
          <Boton tamano="sm" icono="rotate-ccw" className="pointer-coarse:min-h-12" onClick={onReintentar}>Reintentar</Boton>
        </div>
      )}
      {r && (
        <div className={`${BURBUJA} flex flex-col gap-6 border border-border bg-card p-6 max-sm:p-4 text-foreground`}>
          <div className={r.ia === 'texto' ? 'sr-only' : 'flex flex-col gap-2'}>
            <h3 className="m-0 text-base font-semibold">{t.hecho ? (t.hecho.deshacer ? 'Hecho' : 'Sin cambios') : r.titulo}</h3>
            {!!r.hice?.length && !t.hecho && <Hice lista={r.hice} />}
            {!r.hice?.length && texto}
          </div>
          {!!r.hice?.length && texto}
          {r.ia === 'texto' && <RespuestaIa t={t} r={r} eco={eco} />}
          {r.propuesta && <Propuesta t={t} p={r.propuesta} eco={eco} onAccion={onAccion} />}
          {!!r.elegir?.length && <Elegir lista={r.elegir} onElegir={eco.elegir} />}
          {r.pasos.length > 0 && (
            <ol className="m-0 flex list-none flex-col gap-2 p-0">
              {r.pasos.map((p, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span aria-hidden="true" className="grid size-6 flex-none place-items-center rounded-full bg-muted text-xs font-semibold tabular-nums">{i + 1}</span>
                  <span className="min-w-0 leading-6"><Escrito t={p} /></span>
                </li>
              ))}
            </ol>
          )}
          {r.acciones.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {r.acciones.map((a, i) => <Boton key={a.txt} variante={i ? 'ghost' : 'soft'} tamano="sm" icono={iconoAccion(a)} className="pointer-coarse:min-h-12" onClick={() => onAccion(a)}>{a.txt}</Boton>)}
            </div>
          )}
          {r.opciones.length > 0 && <Temas etiqueta="Elige una" temas={r.opciones} onTocar={onTocar} />}
          {r.relacionadas.length > 0 && (
            <div className="flex flex-col gap-2">
              <p className="m-0 text-xs text-muted-foreground">También puedes preguntar</p>
              <Temas etiqueta="Preguntas parecidas" temas={r.relacionadas} onTocar={onTocar} />
            </div>
          )}
          {ofrecerIa && (
            <div className="flex flex-col items-start gap-2">
              <Boton variante="soft" tamano="sm" icono="sparkles" className="pointer-coarse:min-h-12" disabled={eco.pensando} onClick={() => eco.aLaIa(t)}>Preguntarle a la IA</Boton>
              <p className="m-0 text-xs text-muted-foreground">Sale de Ecognia lo que escribiste y lo que me pediste recordar, sin nombres ni cédulas.</p>
            </div>
          )}
          {r.ia === 'ecognia' && <p className="m-0 text-xs text-muted-foreground">La IA entendió tu pregunta; la respuesta es de Ecognia y no salió de aquí.</p>}
          {r.resultado === 'respuesta' && r.turno && <Opinion t={t} onOpinar={onOpinar} />}
        </div>
      )}
    </li>
  );
}
