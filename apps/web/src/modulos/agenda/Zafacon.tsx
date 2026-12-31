import { useEffect, useRef, useState } from 'react';
import { Boton, Modal, Tarjeta, Vacio, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { api } from '@/lib/api';
import { enviar } from './api';
import { diaCorto, h12 } from './util';

/**
 * El zafacón de la Agenda (#agTrashDropzone del CRM): mientras arrastras una cita aparece grande abajo al centro (la esquina derecha es de Eco Jarvis) y la
 * tapa se abre al pasar encima; al soltarla ahí, la cita cae dentro y va a la papelera. Además (mejora): siempre está a
 * mano en pequeño y, al tocarlo, muestra las citas borradas hoy para sacarlas de ahí sin ir al módulo Papelera.
 * Celular y tablet (Carlos, 3-dic, opción 1): el botón solo aparece mientras arrastras una cita, para no tapar la franja
 * libre de la rejilla; las borradas se abren desde «⋯ › Zafacón» en una ventana (`lista`).
 * Carlos (30-dic-2026): el zafacón dice cuánto tiempo guarda cada cita (30 días por defecto, Configuración › Horarios ›
 * Agendamiento). Pasado el plazo la cita sale de aquí y queda archivada: no se borra de la base.
 */
interface Borrada { id: number; nombre: string; estudio: string | null; fecha: string; borrada: string; hasta: string; motivo: string | null; por: string | null }
const CLAVE = '/api/agenda/papelera_hoy';

export const SIN_FAB = '(width < 64rem), (pointer: coarse)';
export function useBorradas() {
  const { datos } = useConsulta(CLAVE, () => api<{ rows: Borrada[]; dias?: number }>(CLAVE), { cadaMs: 60_000 });
  return { rows: datos?.rows ?? [], dias: datos?.dias ?? 30 };
}
const plazo = (dias: number) => `Se pueden sacar durante ${dias} día${dias === 1 ? '' : 's'}; después quedan archivadas.`;

export function Zafacon({ lista, onLista }: { lista: boolean; onLista: (v: boolean) => void }) {
  const [ab, setAb] = useState(false);
  const [ocupado, setOcupado] = useState(0);
  const caja = useRef<HTMLDivElement>(null);
  const { rows, dias } = useBorradas();
  const n = rows.length;
  useEffect(() => {
    if (!ab) return;
    const fuera = (e: PointerEvent) => { if (!caja.current?.contains(e.target as Node)) setAb(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAb(false); };
    document.addEventListener('pointerdown', fuera); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', fuera); document.removeEventListener('keydown', esc); };
  }, [ab]);
  const sacar = async (b: Borrada) => {
    setOcupado(b.id);
    try { toast('ok', (await enviar('restaurar', { id: b.id })).msg); } catch (e) { toast('error', e instanceof Error ? e.message : 'No se pudo restaurar.'); } finally { setOcupado(0); }
  };
  const contenido = !n ? <Vacio icono="trash-2" titulo="El zafacón está vacío" detalle={`Arrastra una cita aquí para borrarla. ${plazo(dias)}`} /> : (
    <ul className="m-0 list-none p-0 [&_li]:flex [&_li]:items-center [&_li]:gap-2.5 [&_li]:border-b [&_li]:border-border [&_li]:py-2 animable:[&_li]:animate-zafa-pop [&_li_p]:m-0 [&_li_p]:flex [&_li_p]:min-w-0 [&_li_p]:flex-1 [&_li_p]:flex-col [&_li_b]:truncate [&_li_b]:text-dato [&_li_small]:truncate [&_li_small]:text-xs [&_li_small]:text-muted-foreground">
      {rows.map((b) => (
        <li key={b.id}>
          <p><b>{b.nombre}</b><small>{diaCorto(b.fecha.slice(0, 10))} · {h12(b.fecha.slice(11, 16))}{b.estudio ? ` · ${b.estudio}` : ''}</small>
            <small className="opacity-80">Borrada {diaCorto(b.borrada.slice(0, 10))} {h12(b.borrada.slice(11, 16))}{b.por ? ` por ${b.por}` : ''}{b.motivo ? ` · ${b.motivo}` : ''}</small>
            {b.hasta && <small className="opacity-80">Se puede sacar hasta el {diaCorto(b.hasta)}</small>}</p>
          <Boton variante="soft" tamano="sm" icono="rotate-ccw" disabled={ocupado === b.id} onClick={() => void sacar(b)}>Sacar</Boton>
        </li>
      ))}
    </ul>
  );
  return (
    <>
    <Modal abierto={lista} onCerrar={() => onLista(false)} titulo="Zafacón" subtitulo={plazo(dias)} icono="trash-2">{contenido}</Modal>
    <div className="zafa-caja print:hidden" ref={caja}>
      {ab && (
        <Tarjeta libre clase="absolute left-1/2 -translate-x-1/2 bottom-full mb-2.5 overflow-auto rounded-2xl p-3 tam-zafa-pop scroll-oculto shadow-xl animable:animate-zafa-pop [&_header]:mb-1.5 [&_header]:flex [&_header]:flex-col [&_header_small]:text-xs [&_header_small]:text-muted-foreground" role="dialog" aria-label="Citas en el zafacón">
          <header><b>Zafacón</b><small>{plazo(dias)}</small></header>
          {contenido}
        </Tarjeta>
      )}
      <button type="button" className="ag-zafa group/zafa relative grid size-11 cursor-pointer place-items-center rounded-full border-2 border-destructive/55 bg-card p-0 text-destructive zafacon hover:scale-106 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-primary active:scale-94 [&.is-blanco]:scale-115 [&.is-blanco]:bg-destructive [&.is-blanco]:text-white [&_svg]:size-11/20 [&_svg]:overflow-visible" aria-expanded={ab} onClick={() => setAb(!ab)}
        aria-label={`Zafacón: ${n} cita${n === 1 ? '' : 's'} borrada${n === 1 ? '' : 's'} (se guardan ${dias} días)`} title={`Suelta aquí una cita para borrarla · toca para ver las borradas (se guardan ${dias} días)`}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path className="fill-current" d="M6 8h12l-1 12.5c-.05.85-.75 1.5-1.6 1.5H8.6c-.85 0-1.55-.65-1.6-1.5L6 8Z" />
          <rect x="9" y="11" width="1.6" height="7" rx=".8" className="fill-white/55" /><rect x="13.4" y="11" width="1.6" height="7" rx=".8" className="fill-white/55" />
          <g className="tapa-zafa"><rect x="4" y="6" width="16" height="2" rx="1" /><path d="M9.5 6 10 4h4l.5 2" /></g>
        </svg>
        {n > 0 && <span className="absolute -top-1 -right-1 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-destructive px-1 text-2xs font-extrabold text-white">{n}</span>}
      </button>
    </div>
    </>
  );
}
