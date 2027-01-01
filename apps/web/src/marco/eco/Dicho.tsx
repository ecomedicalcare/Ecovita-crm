import type { AccionEco } from '@ecovita/shared';
import { Boton } from '@/kit';
import { cn } from '@/lib/utils';
import type { Turno } from './useEco';

/** Un botón a donde lleva la respuesta. */
export const iconoAccion = (a: AccionEco) => ({ cita: 'calendar-plus', recorrido: 'route', preguntas: 'list-checks', memoria: 'brain', ir: 'arrow-right', modulo: 'arrow-right' })[a.tipo];

/**
 * eco-17 · Un texto que se va escribiendo: salen las primeras `hasta` palabras y lo demás ya tiene su sitio, así nada brinca. Entiende
 * **negrita**; lo demás se escribe tal cual (nunca HTML). Con `hasta` las palabras no cambian de elemento al terminar: el lector de
 * pantalla lo anuncia una sola vez.
 */
export function Escrito({ t, hasta }: { t: string; hasta?: number }) {
  let n = 0;
  return <>{t.split('**').map((x, i) => {
    const dentro = hasta === undefined ? x : x.split(' ').map((w, j) => { if (j) n++; const k = n; return <span key={j}>{j > 0 && ' '}<span className={cn('transition-opacity dur-control', k < hasta ? 'opacity-100' : 'opacity-0')}>{w}</span></span>; });
    return i % 2 ? <b key={i} className="font-semibold">{dentro}</b> : <span key={i}>{dentro}</span>;
  })}</>;
}

/** eco-17 (Carlos, 28-dic-2026: «que se quede tipo esfera hablando») · Lo que Eco contesta sin salir de la esfera: la pregunta arriba, la respuesta escribiéndose y a dónde ir. */
export function RespuestaEnEsfera({ t, dichas, onAccion, onChat, onReintentar }: { t: Turno; dichas: number; onAccion: (a: AccionEco) => void; onChat: () => void; onReintentar: () => void }) {
  const r = t.respuesta, listo = !!r && dichas >= r.texto.split(' ').length;
  return (
    <div data-eco-dicho="" className="mx-auto flex w-full max-w-3xl flex-col items-center gap-4 text-center max-md:order-first">
      <div className="flex flex-col items-center gap-2">
      <p className="m-0 text-sm text-muted-foreground"><span className="sr-only">Preguntaste: </span>{t.pregunta}</p>
      <p className="m-0 min-h-14 text-lg leading-snug font-medium text-balance whitespace-pre-line max-md:min-h-12 max-md:text-base" aria-live="polite">
        {t.error ? t.error : r ? <Escrito t={r.texto || r.titulo} hasta={dichas} /> : 'Déjame ver…'}
      </p>
      </div>
      <div className={cn('flex min-h-10 flex-wrap justify-center gap-2 transition-opacity dur-entrada pointer-coarse:min-h-12', !t.error && !listo && 'invisible opacity-0')}>
        {t.error ? <Boton tamano="sm" icono="rotate-ccw" className="pointer-coarse:min-h-12" onClick={onReintentar}>Reintentar</Boton>
          : r && <>{r.acciones.slice(0, 2).map((a, i) => <Boton key={a.txt} variante={i ? 'ghost' : 'soft'} tamano="sm" icono={iconoAccion(a)} className="pointer-coarse:min-h-12" onClick={() => onAccion(a)}>{a.txt}</Boton>)}<Boton variante="ghost" tamano="sm" icono="message-circle" className="pointer-coarse:min-h-12" onClick={onChat}>Ver en el chat</Boton></>}
      </div>
    </div>
  );
}
