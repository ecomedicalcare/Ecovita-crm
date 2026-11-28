import { useId, type CSSProperties, type ReactNode } from 'react';
import { Icono } from './Icono';

/**
 * Piezas elegidas por Carlos en la galería (22-nov-2026), con la línea del kit y el acento del módulo (var(--ck-acc)):
 * BordeVivo, KpiChispa, LineaTiempo y Acordeon. Funcionan en claro y oscuro, con el dedo y sin animación si se pide.
 */

/** Borde con un destello que lo recorre (Magic UI · Border Beam): para marcar lo que está en curso (urgente, en atención). */
export function BordeVivo({ children, activo = true, tono, className = '' }: { children: ReactNode; activo?: boolean; tono?: string; className?: string }) {
  return <div className={`ck-beam${activo ? ' is-on' : ''} ${className}`} style={tono ? { ['--beam' as string]: tono } : undefined}>{children}</div>;
}

/** KPI con mini gráfica (shadcn Charts · Tremor): el número, su cambio y la tendencia en una línea. */
export function KpiChispa({ etiqueta, valor, serie, cambio, sufijoCambio = '', unidad = '%', icono, tono, sub, onClick, ayuda }:
  { etiqueta: string; valor: ReactNode; serie: number[]; cambio?: number; sufijoCambio?: string; /** «%» (variación relativa) o « pts» (puntos). */ unidad?: string; icono?: string; tono?: string;
    /** Línea chica debajo del cambio («12 citas cobradas»). */ sub?: ReactNode;
    /** Si se da, toda la tarjeta es un botón (abre su módulo); `ayuda` es su nombre accesible extra («Abrir Agenda»). */ onClick?: () => void; ayuda?: string }) {
  const id = useId().replace(/:/g, ''), W = 120, H = 40;
  const min = Math.min(...serie), max = Math.max(...serie), rango = max - min || 1;
  const pts = serie.map((v, i) => [serie.length > 1 ? (i / (serie.length - 1)) * W : W, H - 3 - ((v - min) / rango) * (H - 8)] as const);
  const linea = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const ult = pts[pts.length - 1];
  const sube = (cambio ?? 0) >= 0;
  return (
    <Caja className={`ck-kpic${onClick ? ' is-link' : ''}`} style={tono ? { ['--kpic' as string]: tono } : undefined} onClick={onClick} ayuda={ayuda}>
      <div className="ck-kpic__t">
        <span className="ck-kpic__l">{icono && <Icono n={icono} />}{etiqueta}</span>
        <b className="ck-kpic__v">{valor}</b>
        {cambio !== undefined && <small className={`ck-kpic__c ${sube ? 'is-up' : 'is-down'}`}><Icono n={sube ? 'trending-up' : 'trending-down'} /> {sube ? '+' : ''}{cambio}{unidad}{sufijoCambio}</small>}
        {sub && <small className="ck-kpic__s">{sub}</small>}
      </div>
      {serie.length > 1 && <svg className="ck-kpic__g" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id={`kp${id}`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity=".28" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
        <path d={`${linea} L${W} ${H} L0 ${H} Z`} fill={`url(#kp${id})`} />
        <path d={linea} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        {ult && <circle cx={ult[0]} cy={ult[1]} r="3" fill="currentColor" />}
      </svg>}
    </Caja>
  );
}

function Caja({ className, style, onClick, ayuda, children }: { className: string; style?: CSSProperties; onClick?: () => void; ayuda?: string; children: ReactNode }) {
  return onClick
    ? <button type="button" className={className} style={style} onClick={onClick} title={ayuda}>{children}</button>
    : <div className={className} style={style}>{children}</div>;
}

/** Línea de tiempo (shadcn · Origin UI): eventos en orden, con hora, autor y un punto del tono de cada evento. */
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
