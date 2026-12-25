import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BotonEnlace, Boton, Icono, money } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import type { Tono } from '@/components/ecognia/tonos';
import { FOCO } from '../clases';
import '@/estilos/modulos-propios.css';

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

const TONOS: [Tono, string, string[]][] = [
  ['ok', 'circle-check', ['activo', 'activa', 'vigente', 'firmado', 'finalizado', 'finalizada', 'pagada', 'completada', 'completado', 'entregado', 'informado', 'confirmada', 'impresa']],
  ['aviso', 'hourglass', ['borrador', 'pendiente', 'solicitado', 'en_proceso', 'parcial', 'emitida', 'programada', 'por_vencer']],
  ['peligro', 'ban', ['anulado', 'anulada', 'cancelado', 'cancelada', 'vencida', 'vencido', 'eliminada']],
];
export function Badge({ estado, texto }: { estado: string; texto?: string }) {
  const e = estado.toLowerCase().trim();
  const [tono, ico] = TONOS.find((t) => t[2].includes(e)) ?? ['neutro', 'info'];
  const t = texto ?? (estado.charAt(0).toUpperCase() + estado.slice(1)).replace(/_/g, ' ');
  return <Insignia tono={tono} icono={ico}>{t}</Insignia>;
}
export const VacioPv = ({ ico, txt, cta }: { ico: string; txt: string; cta?: ReactNode }) => (
  <div className="flex flex-col items-center gap-3 px-4 py-10 text-center text-muted-foreground">
    <div className="grid size-17 place-items-center rounded-full bg-marca-suave text-3xl text-primary dark:text-primary-claro animable:animate-ficha-forma"><Icono n={ico} /></div>
    <div className="font-bold text-foreground">{txt}</div>{cta}
  </div>
);
export const Cabecera = ({ ico, titulo, sub, cta }: { ico: string; titulo: string; sub?: string; cta?: ReactNode }) => (
  <header className="mb-4 flex flex-wrap items-center justify-between gap-4">
    <div className="flex items-center gap-3">
      <span className="ficha-icono inline-grid size-9.5 flex-none place-items-center text-white"><Icono n={ico} /></span>
      <div><h3 className="m-0 text-lg font-extrabold">{titulo}</h3>{sub && <p className="m-0 mt-0.5 text-xs text-muted-foreground">{sub}</p>}</div>
    </div>
    {cta && <div className="flex flex-wrap gap-2">{cta}</div>}
  </header>
);
/** Botón-enlace: interno («/ruta») con el enrutador; sin `to`, un botón (`onClick`, p. ej. abrir un PDF); externo en otra pestaña. */
export function Btn({ to, ico, txt, v, onClick }: { to?: string; ico: string; txt: string; v?: 'primary' | 'soft'; onClick?: () => void }) {
  if (!to) return <Boton variante={v} icono={ico} onClick={onClick}>{txt}</Boton>;
  return to.startsWith('/') ? <BotonEnlace variante={v} icono={ico} href={to}>{txt}</BotonEnlace>
    : <BotonEnlace variante={v} icono={ico} href={to} target="_blank" rel="noopener">{txt}</BotonEnlace>;
}
const ACT = `inline-grid size-11 cursor-pointer place-items-center rounded-xl border border-border bg-card p-0 text-muted-foreground no-underline transition-all hover:border-primary hover:bg-marca-suave hover:text-primary animable:hover:-translate-y-px ${FOCO}`;
export const Act = ({ to, ico, t, onClick }: { to?: string; ico: string; t: string; onClick?: () => void }) =>
  to?.startsWith('/') ? <Link to={to} className={ACT} title={t} aria-label={t}><Icono n={ico} /></Link>
    : to ? <a href={to} className={ACT} title={t} aria-label={t} target="_blank" rel="noopener"><Icono n={ico} /></a>
    : <button type="button" className={ACT} title={t} aria-label={t} onClick={onClick}><Icono n={ico} /></button>;

export function Item({ ico, t, s, badge, acts, tono }: { ico: string; t: ReactNode; s?: ReactNode; badge?: ReactNode; acts?: ReactNode; tono?: string; i: number }) {
  return (
    <div data-tono={tono === 'info' ? 'indigo' : 'acc'} className="pac-tono ficha-fila flex items-center gap-3.5 border border-border bg-muted px-4 py-3 transition-all animable:animate-pac-entra hover:border-primary/45 animable:hover:translate-x-1 max-sm:flex-wrap">
      <span className="ficha-gota inline-grid size-9 flex-none place-items-center bg-tono-medio text-tono"><Icono n={ico} /></span>
      <div className="min-w-0 flex-1"><div className="text-sm font-extrabold break-words">{t}</div>{s && <div className="mt-0.5 text-xs leading-snug text-muted-foreground">{s}</div>}</div>
      <div className="flex flex-wrap items-center justify-end gap-2.5 max-sm:w-full max-sm:justify-between">{badge}{acts && <div className="inline-flex gap-1">{acts}</div>}</div>
    </div>
  );
}

/** Tarjeta de la ficha: fondo suave, borde y el tono de `data-tono`. */
export const TARJETA = 'pac-tono ficha-tarjeta relative min-w-0 border border-border bg-muted px-4.5 pt-4 pb-4.5 transition-all animable:animate-pac-sube hover:shadow-card animable:hover:-translate-y-0.5';
export const Titulo = ({ ico, children, nota }: { ico: string; children: string; nota?: string }) => (
  <div className="mb-2.5 flex items-center gap-2 text-xs font-extrabold tracking-wider text-muted-foreground uppercase">
    <Icono n={ico} className="text-tono" /> {children}{nota && <small className="ml-auto font-semibold tracking-normal normal-case">{nota}</small>}
  </div>
);
export const GRANDE = 'mb-1 text-xl leading-tight font-extrabold tracking-tight break-words';
export const TEXTO = 'text-sm leading-normal text-muted-foreground';
