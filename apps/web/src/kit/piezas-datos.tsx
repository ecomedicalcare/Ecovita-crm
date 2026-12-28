import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Icono } from './Icono';

/* Clases con Tailwind (antes kit/estilos/14-piezas-galeria.css) */
const BEAM = 'relative isolate rounded-[var(--ck-r,18px)] [--beam:var(--ck-acc)]';
const BEAM_ON =
  "before:pointer-events-none before:absolute before:-inset-[1.5px] before:-z-1 before:rounded-[inherit] before:bg-[conic-gradient(from_var(--beam-a),transparent_0_68%,color-mix(in_srgb,var(--beam)_70%,transparent)_82%,var(--beam)_90%,transparent_97%)] animable:before:animate-beam after:pointer-events-none after:absolute after:inset-0 after:-z-1 after:rounded-[inherit] after:bg-card";
const TONO = { ok: '[--t:var(--color-tl-ok)]', warn: '[--t:var(--color-tl-warn)]', danger: '[--t:var(--color-tl-danger)]', info: '[--t:var(--color-tl-info)]' } as const;
const TL_I =
  'relative grid grid-cols-tl gap-[.6rem] pb-[.9rem] not-last:before:absolute not-last:before:top-6 not-last:before:bottom-0 not-last:before:left-[calc(.8rem-1px)] not-last:before:w-[2px] not-last:before:bg-border';
const TL_P =
  'grid size-tl place-items-center rounded-full border-2 border-[color-mix(in_srgb,var(--t)_45%,transparent)] bg-[color-mix(in_srgb,var(--t)_13%,var(--ck-card))] text-[var(--t)] [&_.crm-ico]:size-3.25';
const TL_C =
  'flex min-w-0 flex-col gap-0.5 pt-0.5 [&>b]:text-pz-84 [&>b]:text-foreground [&>b]:[overflow-wrap:anywhere] [&>small]:text-pz-74 [&>small]:text-muted-foreground';
const AC_I = 'group/ac overflow-hidden rounded-pz-14 border border-border bg-card';
const AC_SUM =
  'flex cursor-pointer list-none items-center gap-[.55rem] px-[.9rem] py-[.7rem] text-pz-86 font-bold text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-marca [&::-webkit-details-marker]:hidden [&>span]:min-w-0 [&>span]:flex-1 group-open/ac:border-b group-open/ac:border-border group-open/ac:bg-linear-to-b/srgb group-open/ac:from-muted group-open/ac:to-transparent group-not-open/ac:hover:bg-muted';
const AC_FL = 'text-muted-foreground group-open/ac:rotate-180 animable:transition-transform animable:duration-250 animable:ease-suave';

/**
 * Piezas elegidas por Carlos en la galería (22-nov-2026), con la línea del kit y el acento del módulo (var(--ck-acc)):
 * BordeVivo, LineaTiempo y Acordeon (la tarjeta de cifra pasó a `TarjetaCifra`, ui-3 D3). Funcionan en claro y oscuro, con el dedo y sin animación si se pide.
 */

/** Borde con un destello que lo recorre (Magic UI · Border Beam): para marcar lo que está en curso (urgente, en atención). */
export function BordeVivo({ children, activo = true, tono, className = '' }: { children: ReactNode; activo?: boolean; tono?: string; className?: string }) {
  return <div className={cn(BEAM, activo && BEAM_ON, className)} style={tono ? { ['--beam' as string]: tono } : undefined}>{children}</div>;
}

/** KPI con mini gráfica (shadcn Charts · Tremor): el número, su cambio y la tendencia en una línea. */
export interface EventoTiempo { titulo: ReactNode; detalle?: ReactNode; fecha?: string; icono?: string; tono?: 'ok' | 'warn' | 'danger' | 'info' }
export function LineaTiempo({ eventos, vacio = 'Sin actividad todavía.' }: { eventos: EventoTiempo[]; vacio?: string }) {
  if (!eventos.length) return <p className="m-0 text-pz-82 text-muted-foreground">{vacio}</p>;
  return (
    <ol className="m-0 flex list-none flex-col p-0">
      {eventos.map((e, i) => (
        <li key={i} className={cn(TL_I, e.tono ? TONO[e.tono] : '[--t:var(--ck-acc)]')}>
          <span className={TL_P} aria-hidden="true">{e.icono && <Icono n={e.icono} />}</span>
          <div className={TL_C}><b>{e.titulo}</b>{(e.fecha || e.detalle) && <small>{e.fecha}{e.fecha && e.detalle ? ' · ' : ''}{e.detalle}</small>}</div>
        </li>))}
    </ol>
  );
}

/** Acordeón (Radix Accordion) con <details>: funciona con teclado y lector de pantalla sin JS; `uno` = se abre de a uno. */
export interface SeccionAcordeon { id: string; titulo: ReactNode; icono?: string; contenido: ReactNode; abierta?: boolean }
export function Acordeon({ secciones, uno = false }: { secciones: SeccionAcordeon[]; uno?: boolean }) {
  const nombre = useId();
  return (
    <div className="flex flex-col gap-[.45rem]">
      {secciones.map((s) => (
        <details key={s.id} className={AC_I} open={s.abierta} name={uno ? nombre : undefined}>
          <summary className={AC_SUM}>{s.icono && <Icono n={s.icono} />}<span>{s.titulo}</span><Icono n="chevron-down" className={AC_FL} /></summary>
          <div className="px-[.9rem] pt-3 pb-[.9rem] text-pz-84 text-foreground">{s.contenido}</div>
        </details>))}
    </div>
  );
}
