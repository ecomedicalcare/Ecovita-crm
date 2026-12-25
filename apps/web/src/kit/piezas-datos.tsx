import { useId, type ReactNode } from 'react';
import { Icono } from './Icono';

/**
 * Piezas elegidas por Carlos en la galería (22-nov-2026), con la línea del kit y el acento del módulo (var(--ck-acc)):
 * BordeVivo, LineaTiempo y Acordeon (la tarjeta de cifra pasó a `TarjetaCifra`, ui-3 D3). Funcionan en claro y oscuro, con el dedo y sin animación si se pide.
 */

/** Borde con un destello que lo recorre (Magic UI · Border Beam): para marcar lo que está en curso (urgente, en atención). */
export function BordeVivo({ children, activo = true, tono, className = '' }: { children: ReactNode; activo?: boolean; tono?: string; className?: string }) {
  return <div className={`ck-beam${activo ? ' is-on' : ''} ${className}`} style={tono ? { ['--beam' as string]: tono } : undefined}>{children}</div>;
}

/** KPI con mini gráfica (shadcn Charts · Tremor): el número, su cambio y la tendencia en una línea. */
export interface EventoTiempo { titulo: ReactNode; detalle?: ReactNode; fecha?: string; icono?: string; tono?: 'ok' | 'warn' | 'danger' | 'info' }
export function LineaTiempo({ eventos, vacio = 'Sin actividad todavía.' }: { eventos: EventoTiempo[]; vacio?: string }) {
  if (!eventos.length) return <p className="ck-tl__vacio">{vacio}</p>;
  return (
    <ol className="ck-tl">
      {eventos.map((e, i) => (
        <li key={i} className={`ck-tl__i${e.tono ? ` is-${e.tono}` : ''}`}>
          <span className="ck-tl__p" aria-hidden="true">{e.icono && <Icono n={e.icono} />}</span>
          <div className="ck-tl__c"><b>{e.titulo}</b>{(e.fecha || e.detalle) && <small>{e.fecha}{e.fecha && e.detalle ? ' · ' : ''}{e.detalle}</small>}</div>
        </li>))}
    </ol>
  );
}

/** Acordeón (Radix Accordion) con <details>: funciona con teclado y lector de pantalla sin JS; `uno` = se abre de a uno. */
export interface SeccionAcordeon { id: string; titulo: ReactNode; icono?: string; contenido: ReactNode; abierta?: boolean }
export function Acordeon({ secciones, uno = false }: { secciones: SeccionAcordeon[]; uno?: boolean }) {
  const nombre = useId();
  return (
    <div className="ck-acord">
      {secciones.map((s) => (
        <details key={s.id} className="ck-acord__i" open={s.abierta} name={uno ? nombre : undefined}>
          <summary>{s.icono && <Icono n={s.icono} />}<span>{s.titulo}</span><Icono n="chevron-down" className="ck-acord__fl" /></summary>
          <div className="ck-acord__c">{s.contenido}</div>
        </details>))}
    </div>
  );
}
