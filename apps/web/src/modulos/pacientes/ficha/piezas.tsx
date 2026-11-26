import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icono, money } from '@/kit';
import { urlCrm } from '@/lib/crm';
import '@/kit/estilos/modulos/pacientes-ficha.css';

/** Piezas de la ficha (pac-components.php § 1): fechas, insignias de estado, vacío, cabecera, botón, fila y acción. */
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** Las fechas llegan como «AAAA-MM-DDTHH:MM:SS» en la zona de la clínica: se formatean sin pasar por la zona del equipo. */
export function fechaPv(f: string | null | undefined, conHora = false): string {
  if (!f) return '—';
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(f);
  if (!m) return '—';
  return `${m[3]}/${m[2]}/${m[1]}${conHora && m[4] ? ` · ${m[4]}:${m[5]}` : ''}`;
}
export const mesAnio = (f: string) => { const m = /^(\d{4})-(\d{2})/.exec(f); return m ? `${MESES[Number(m[2]) - 1]} ${m[1]}` : ''; };
export const fechaLocal = (f: string) => new Date(f.length <= 10 ? `${f}T00:00:00` : f);
/** Días enteros de hoy a la fecha (negativo si ya pasó). */
export function diasA(f: string | null): number | null {
  if (!f) return null;
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  const d = fechaLocal(f); d.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - hoy.getTime()) / 86400000);
}
export const cuando = (d: number) => (d <= 0 ? 'Hoy' : d === 1 ? 'Mañana' : `En ${d} días`);
export const rd = (n: number) => money(n);

const TONOS: [string, string, string[]][] = [
  ['ok', 'circle-check', ['activo', 'activa', 'vigente', 'firmado', 'finalizado', 'finalizada', 'pagada', 'completada', 'completado', 'entregado', 'informado', 'confirmada', 'impresa']],
  ['warn', 'hourglass', ['borrador', 'pendiente', 'solicitado', 'en_proceso', 'parcial', 'emitida', 'programada', 'por_vencer']],
  ['danger', 'ban', ['anulado', 'anulada', 'cancelado', 'cancelada', 'vencida', 'vencido', 'eliminada']],
];
export function Badge({ estado, texto }: { estado: string; texto?: string }) {
  const e = estado.toLowerCase().trim();
  const [cls, ico] = TONOS.find((t) => t[2].includes(e)) ?? ['neutral', 'info'];
  const t = texto ?? (estado.charAt(0).toUpperCase() + estado.slice(1)).replace(/_/g, ' ');
  return <span className={`pv-badge pv-badge--${cls}`}><Icono n={ico} /> {t}</span>;
}
export const VacioPv = ({ ico, txt, cta }: { ico: string; txt: string; cta?: ReactNode }) => (
  <div className="pv-empty"><div className="pv-empty__ico"><Icono n={ico} /></div><div className="pv-empty__t">{txt}</div>{cta}</div>
);
export const Cabecera = ({ ico, titulo, sub, cta }: { ico: string; titulo: string; sub?: string; cta?: ReactNode }) => (
  <header className="pv-pane__head">
    <div className="pv-pane__title"><span className="pv-pane__ico"><Icono n={ico} /></span><div><h3>{titulo}</h3>{sub && <p>{sub}</p>}</div></div>
    {cta && <div className="pv-pane__cta">{cta}</div>}
  </header>
);
/** Botón-enlace: interno («/ruta») con Link; sin `to`, un botón (`onClick`, p. ej. abrir un PDF); del CRM (.php) en otra pestaña. */
export function Btn({ to, ico, txt, v, onClick }: { to?: string; ico: string; txt: string; v?: 'primary' | 'soft'; onClick?: () => void }) {
  const cls = `pv-btn${v ? ` pv-btn--${v}` : ''}`;
  if (!to) return <button type="button" className={cls} onClick={onClick}><Icono n={ico} /> {txt}</button>;
  return to.startsWith('/') ? <Link to={to} className={cls}><Icono n={ico} /> {txt}</Link>
    : <a href={urlCrm(to) ?? to} className={cls} target="_blank" rel="noopener"><Icono n={ico} /> {txt}</a>;
}
export const Act = ({ to, ico, t, onClick }: { to?: string; ico: string; t: string; onClick?: () => void }) =>
  to?.startsWith('/') ? <Link to={to} className="pv-act" title={t} aria-label={t}><Icono n={ico} /></Link>
    : to ? <a href={urlCrm(to) ?? to} className="pv-act" title={t} aria-label={t} target="_blank" rel="noopener"><Icono n={ico} /></a>
    : <button type="button" className="pv-act" title={t} aria-label={t} onClick={onClick}><Icono n={ico} /></button>;

export function Item({ ico, t, s, badge, acts, tono, i }: { ico: string; t: ReactNode; s?: ReactNode; badge?: ReactNode; acts?: ReactNode; tono?: string; i: number }) {
  return (
    <div className={`pv-item${tono ? ` pv-item--${tono}` : ''}`} style={{ ['--i' as string]: i }}>
      <span className="pv-item__ico"><Icono n={ico} /></span>
      <div className="pv-item__main"><div className="pv-item__t">{t}</div>{s && <div className="pv-item__s">{s}</div>}</div>
      <div className="pv-item__side">{badge}{acts && <div className="pv-acts">{acts}</div>}</div>
    </div>
  );
}
