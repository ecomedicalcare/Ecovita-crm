import { useEffect, useState } from 'react';
import { ESTADO_PACS, MODALIDAD_PACS, drPacs, type EstadoPacs, type FilaPacs, type ModalidadPacs } from '@ecovita/shared';
import { Icono, nf, nombreLegible } from '@/kit';
import { apiBlob } from '@/lib/api';
import { urlArchivo } from '../api';

/** Piezas que repiten la lista, la historia y el visor (tagEstado, tagModal, informe con vigencia de pacs.js). */
export const nombrePac = (p: { nombre: string; apellido: string }) => nombreLegible(`${p.nombre} ${p.apellido}`) || 'Paciente';
export const nombreMed = (n: string | null | undefined, sx: string | null | undefined) => (n ? `${drPacs(sx)} ${n.trim()}` : '');
export const colorSexo = (sx: string) => (sx.toUpperCase() === 'F' ? '#db2777' : sx.toUpperCase() === 'M' ? '#2563eb' : '#64748b');
export const cedula = (c: string) => { const d = c.replace(/\D/g, ''); return /^[\d-]+$/.test(c.trim()) && d.length === 11 ? `${d.slice(0, 3)}-${d.slice(3, 10)}-${d.slice(10)}` : c.trim(); };
export const mesAnio = (f: string | null) => { const d = f ? new Date(`${f.slice(0, 10)}T12:00:00`) : null; return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString('es-DO', { month: 'short', year: 'numeric' }).replace('.', '') : ''; };

export function TagEstado({ e }: { e: EstadoPacs }) {
  const x = ESTADO_PACS[e];
  return <span className={`ck-tag ck-tag--${x?.tono ?? 'info'}`}><Icono n={x?.ico ?? 'circle'} /> {x?.l ?? e}</span>;
}
/** Sigla visible de la modalidad: «OTR» es interna, a la vista dice «Otros» (TXT-031). */
export const sigla = (m: string) => (m === 'OTR' ? 'Otros' : m);

export function TagModal({ m }: { m: ModalidadPacs }) {
  const x = MODALIDAD_PACS[m] ?? MODALIDAD_PACS.OTR;
  return <span className="px-mod" style={{ ['--k' as string]: x.color }} title={x.l}><Icono n={x.ico} /> {sigla(m)}</span>;
}

/** Informe con su vigencia: anillo con los días (firmado), borrador, en corrección o «por informar». */
export function InformeVig({ e, meses, largo = true }: { e: Pick<FilaPacs, 'informe' | 'estado'>; meses: number; largo?: boolean }) {
  const inf = e.informe;
  if (inf?.estado === 'final' && inf.dias != null) {
    const dd = inf.dias, total = Math.max(1, Math.round(meses * 30.44));
    const pct = dd < 0 ? 100 : Math.max(4, Math.min(100, Math.round((dd / total) * 100)));
    return (
      <div className={`ck-ringwrap${dd < 0 ? ' is-danger' : dd <= 30 ? ' is-warn' : ''}`} title={`Vigencia del informe: ${meses} meses desde la firma`}>
        <span className="ck-ring" style={{ ['--ck-p' as string]: pct }}><b>{dd < 0 ? <Icono n="alarm-clock" /> : nf(dd)}</b></span>
        {largo && <span className="ck-ringwrap__t"><b>{dd < 0 ? 'Vencido' : 'Firmado'}</b>
          <small><span className="px-nw">{dd < 0 ? `hace ${nf(-dd)} días` : `vigente ${nf(dd)} días`}</span>{inf.version > 1 && <span className="px-nw"> · v{inf.version}</span>}</small></span>}
      </div>);
  }
  if (inf?.estado === 'corregido') return <span className="ck-tag ck-tag--warn"><Icono n="pencil" /> En corrección</span>;
  if (inf?.estado === 'borrador') return <span className="ck-tag ck-tag--warn"><Icono n="file-pen-line" /> Borrador</span>;
  if (e.estado === 'cancelado') return <span className="ck-muted">—</span>;
  if (e.estado === 'completado') return <span className="px-pend"><Icono n="hourglass" /> Por informar</span>;
  return <span className="ck-muted">—</span>;
}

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
  if (falla) return <>{respaldo ?? <span className="px-noimg"><Icono n="image-off" /></span>}</>;
  if (!url) return <span className={`px-imgcarga ${className ?? ''}`} aria-busy="true" />;
  return <img src={url} alt={alt} className={className} loading="lazy" decoding="async" />;
}
