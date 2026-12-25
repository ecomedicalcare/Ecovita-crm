import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import type { CategoriaTarea, Tarea } from '@ecovita/shared';
import { NOMBRES_CATEGORIA } from '@ecovita/shared';
import { Icono } from '@/kit';
import { h12 } from '../util';
import type { TareasAgenda } from './useTareasAgenda';

/** Chip de una tarea en la Agenda (ag-task-chip del CRM): círculo para completar o reabrir, hora, título y categoría. */
const ICO: Record<CategoriaTarea, string> = { general: 'circle-dot', llamada: 'phone', seguimiento: 'user-round-check', resultados: 'file-check', administrativo: 'briefcase', compras: 'shopping-cart' };
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'], MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const fechaCorta = (f: string) => { const d = new Date(`${f}T00:00:00`); return `${DIAS[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()]}`; };
const corta = (h: string) => h12(h).replace(' a. m.', 'a').replace(' p. m.', 'p');

export function ChipTarea({ t, ta, conFecha }: { t: Tarea; ta: TareasAgenda; conFecha?: boolean }) {
  const tip = [t.titulo, t.hora && h12(t.hora), t.paciente && `Paciente: ${t.paciente}`, t.asignado_nombre && `Asignada a ${t.asignado_nombre}`, t.completada && 'Completada'].filter(Boolean).join(' · ');
  return (
    <div role="button" tabIndex={0} className={cn('ag-tchip chip-tarea flex min-w-0 cursor-pointer items-center gap-1 rounded-md py-0.5 pr-1.5 pl-1 text-chip text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary', `p-${t.prioridad}`, t.completada && 'is-hecha border-solid! opacity-62')} title={tip} data-tarea={t.id}
      onClick={ta.abrir} onKeyDown={(e) => { if (e.key === 'Enter') ta.abrir(); else if (e.key === ' ') { e.preventDefault(); ta.completar(t); } }}>
      <button type="button" className="casilla-tarea inline-grid size-4 flex-none cursor-pointer place-items-center rounded-full bg-card p-0 text-white active:scale-82 disabled:cursor-not-allowed disabled:opacity-50" role="checkbox" aria-checked={t.completada} aria-label={`${t.completada ? 'Reabrir' : 'Marcar hecha'}: ${t.titulo}`}
        disabled={!t.puede_completar} onClick={(e) => { e.stopPropagation(); ta.completar(t); }}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 8.4 6.8 11 12 5.4" /></svg>
      </button>
      <span className={cn('ag-tchip__t min-w-0 flex-1 truncate [&_b]:font-extrabold', t.completada && 'line-through')}>{conFecha && <b>{fechaCorta(t.fecha)} </b>}{t.hora && <b>{corta(t.hora)} </b>}{t.titulo}</span>
      <span className="ag-tchip__cat inline-flex text-muted-foreground [&_.crm-ico]:size-3.25" aria-hidden="true" title={NOMBRES_CATEGORIA[t.categoria]}><Icono n={ICO[t.categoria] ?? 'circle-dot'} /></span>
    </div>
  );
}

/** Las tareas de un día con «+N tareas» (que abre Tareas) cuando no caben. */
export function TareasDia({ ta, fecha, max }: { ta: TareasAgenda; fecha: string; max?: number }) {
  const l = ta.porDia.get(fecha) ?? [];
  if (!l.length) return null;
  const ver = max ? l.slice(0, max) : l;
  return (
    <>
      {ver.map((t) => <ChipTarea key={t.id} t={t} ta={ta} />)}
      {l.length > ver.length && <button type="button" className="cursor-pointer self-start rounded-md border-0 bg-transparent px-1 text-2xs font-bold text-muted-foreground hover:bg-muted hover:text-foreground" onClick={ta.abrir}>+{l.length - ver.length} tarea{l.length - ver.length === 1 ? '' : 's'}</button>}
    </>
  );
}

/** Lista: bloque plegable «Tareas del período» (ag-list-tasks). */
export function TareasPeriodo({ ta }: { ta: TareasAgenda }) {
  if (!ta.todas.length) return null;
  const pend = ta.todas.filter((t) => !t.completada).length;
  return (
    <details className="ag-tper mb-3 rounded-2xl border border-border bg-card px-3 py-2.25 print:hidden" open>
      <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-extrabold text-foreground [&::-webkit-details-marker]:hidden [&_.crm-ico]:text-muted-foreground"><Icono n="list-checks" /> Tareas del período <Insignia tono="info">{pend} pendiente{pend === 1 ? '' : 's'}</Insignia></summary>
      <div className="mt-2 grid grid-cols-meses gap-1.5">{ta.todas.slice(0, 40).map((t) => <ChipTarea key={t.id} t={t} ta={ta} conFecha />)}</div>
    </details>
  );
}
