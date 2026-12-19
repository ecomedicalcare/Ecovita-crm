import { useEffect, useState } from 'react';
import { ESTADO_PACS, MODALIDAD_PACS, drPacs, type EstadoPacs, type FilaPacs, type ModalidadPacs, type TonoPacs } from '@ecovita/shared';
import { Icono, nf, nombreLegible } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import type { Tono } from '@/components/ecognia/tonos';
import { cn } from '@/lib/utils';
import { apiBlob } from '@/lib/api';
import { urlArchivo } from '../api';
import { PUNTO_MOD } from './clases';

/** Piezas que repiten la lista, la historia y el visor: estado, modalidad, informe con vigencia e imagen privada. */
export const nombrePac = (p: { nombre: string; apellido: string }) => nombreLegible(`${p.nombre} ${p.apellido}`) || 'Paciente';
export const nombreMed = (n: string | null | undefined, sx: string | null | undefined) => (n ? `${drPacs(sx)} ${n.trim()}` : '');
/** Color por sexo: solo lo usan todavía las pantallas de la ronda B (historia y nuevo); la bandeja y el estudio van neutros. */
export const colorSexo = (sx: string) => (sx.toUpperCase() === 'F' ? '#db2777' : sx.toUpperCase() === 'M' ? '#2563eb' : '#64748b');
export const cedula = (c: string) => { const d = c.replace(/\D/g, ''); return /^[\d-]+$/.test(c.trim()) && d.length === 11 ? `${d.slice(0, 3)}-${d.slice(3, 10)}-${d.slice(10)}` : c.trim(); };
export const mesAnio = (f: string | null) => { const d = f ? new Date(`${f.slice(0, 10)}T12:00:00`) : null; return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString('es-DO', { month: 'short', year: 'numeric' }).replace('.', '') : ''; };

/** Tono de PACS → tono del kit («viol» quedó en aviso: «Por informar» se ve igual en todo el CRM). */
export const TONO_PACS: Record<TonoPacs, Tono> = { info: 'info', warn: 'aviso', viol: 'aviso', ok: 'ok', danger: 'peligro' };

export function TagEstado({ e }: { e: EstadoPacs }) {
  const x = ESTADO_PACS[e];
  return <Insignia tono={TONO_PACS[x?.tono ?? 'info']} icono={x?.ico ?? 'circle'}>{x?.l ?? e}</Insignia>;
}
/** Sigla visible de la modalidad: «OTR» es interna, a la vista dice «Otros» (TXT-031). */
export const sigla = (m: string) => (m === 'OTR' ? 'Otros' : m);

/** Modalidad: la sigla en letra neutra y su color solo en el punto de 8 px (contraste AA en claro y oscuro). */
export function TagModal({ m, className }: { m: ModalidadPacs; className?: string }) {
  const x = MODALIDAD_PACS[m] ?? MODALIDAD_PACS.OTR;
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap text-foreground', className)} title={x.l}>
      <span className={cn('size-2 flex-none rounded-full', PUNTO_MOD[m] ?? PUNTO_MOD.OTR)} aria-hidden="true" />
      {sigla(m)}
    </span>
  );
}

const TRAZO: Record<'ok' | 'aviso' | 'peligro', string> = { ok: 'text-ok', aviso: 'text-aviso', peligro: 'text-destructive' };

/** Anillo de vigencia (32 px): el trazo es la parte vigente; los días van al centro. */
function Anillo({ pct, tono, children }: { pct: number; tono: keyof typeof TRAZO; children: React.ReactNode }) {
  const r = 14, c = 2 * Math.PI * r;
  return (
    <span className="relative grid size-8 flex-none place-items-center">
      <svg viewBox="0 0 32 32" aria-hidden="true" className={cn('absolute inset-0 size-full -rotate-90', TRAZO[tono])}>
        <circle cx="16" cy="16" r={r} fill="none" stroke="currentColor" strokeWidth="3" className="opacity-20" />
        <circle cx="16" cy="16" r={r} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} />
      </svg>
      <b className="relative text-2xs font-bold text-foreground tabular-nums [&>svg]:size-3.5">{children}</b>
    </span>
  );
}

/** Informe con su vigencia: anillo con los días (firmado), borrador, en corrección o «Por informar». */
export function InformeVig({ e, meses, largo = true }: { e: Pick<FilaPacs, 'informe' | 'estado'>; meses: number; largo?: boolean }) {
  const inf = e.informe;
  if (inf?.estado === 'final' && inf.dias != null) {
    const dd = inf.dias, total = Math.max(1, Math.round(meses * 30.44));
    const pct = dd < 0 ? 100 : Math.max(4, Math.min(100, Math.round((dd / total) * 100)));
    return (
      <span className="inline-flex min-w-0 items-center gap-2" title={`Vigencia del informe: ${meses} meses desde la firma`}>
        <Anillo pct={pct} tono={dd < 0 ? 'peligro' : dd <= 30 ? 'aviso' : 'ok'}>{dd < 0 ? <Icono n="alarm-clock" /> : nf(dd)}</Anillo>
        {largo && (
          <span className="grid min-w-0 leading-tight">
            <b className="text-sm font-semibold">{dd < 0 ? 'Vencido' : 'Firmado'}</b>
            <small className="text-xs text-muted-foreground">
              <span className="whitespace-nowrap">{dd < 0 ? `hace ${nf(-dd)} días` : `vigente ${nf(dd)} días`}</span>
              {inf.version > 1 && <span className="whitespace-nowrap"> · v{inf.version}</span>}
            </small>
          </span>
        )}
      </span>
    );
  }
  if (inf?.estado === 'corregido') return <Insignia tono="aviso" icono="pencil">En corrección</Insignia>;
  if (inf?.estado === 'borrador') return <Insignia tono="aviso" icono="file-pen-line">Borrador</Insignia>;
  if (e.estado === 'completado') return <Insignia tono="aviso" icono="hourglass">Por informar</Insignia>;
  return <span className="text-muted-foreground">—</span>;
}

const CAJA_IMG = 'grid size-full min-h-12 place-items-center rounded-md bg-muted text-muted-foreground';

/**
 * Imagen privada del estudio: se pide por la API con la sesión (las imágenes clínicas nunca tienen URL pública) y se
 * muestra con una URL local que se libera al desmontar. Si no se puede (archivo aún en el CRM), queda el respaldo.
 */
export function ImagenPrivada({ id, alt = '', className, respaldo }: { id: number; alt?: string; className?: string; respaldo?: React.ReactNode }) {
  const [url, setUrl] = useState<string | null>(null), [falla, setFalla] = useState(false);
  useEffect(() => {
    let vivo = true, u: string | null = null;
    setUrl(null); setFalla(false);
    apiBlob(urlArchivo(id, 'mini')).then((b) => { if (!vivo) return; u = URL.createObjectURL(b); setUrl(u); }).catch(() => vivo && setFalla(true));
    return () => { vivo = false; if (u) URL.revokeObjectURL(u); };
  }, [id]);
  if (falla) return <>{respaldo ?? <span className={CAJA_IMG}><Icono n="image-off" /></span>}</>;
  if (!url) return <span className={cn(CAJA_IMG, 'animate-pulse motion-reduce:animate-none', className)} aria-busy="true" />;
  return <img src={url} alt={alt} className={className} loading="lazy" decoding="async" />;
}
