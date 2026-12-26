import { useEffect, useState } from 'react';
import { Boton, Icono } from '@/kit';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

/** Si el RNC o la cédula pasa su dígito verificador (verde) o por qué no (ámbar); lo usan Contactos y Seguros. */
export function EstadoDocumento({ doc, rnc }: { doc: { ok: boolean; tipo?: string | null; motivo?: string }; rnc?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-1 font-semibold [&_svg]:size-3.5', doc.ok ? 'text-ok-texto' : 'text-aviso-texto')}>
      <Icono n={doc.ok ? 'circle-check' : 'triangle-alert'} />{doc.ok ? (doc.tipo === 'cedula' && !rnc ? 'Cédula válida' : 'RNC válido') : doc.motivo}
    </span>
  );
}

/**
 * Lo que dice el padrón de la DGII de un RNC o cédula (fin-5a): razón social, estado y régimen, con «Usar estos datos».
 * Avisa si el contribuyente está suspendido o dado de baja (no debería recibir crédito fiscal). Sin padrón importado no muestra nada.
 */
export interface FilaPadron { rnc: string; nombre: string; nombre_comercial: string; actividad: string; estado: string; regimen: string }
export const buscarPadron = (q: string) => api<FilaPadron[]>(`/api/padron/buscar?q=${encodeURIComponent(q)}`).catch(() => [] as FilaPadron[]);

export function DatoPadron({ rnc, onUsar }: { rnc: string; onUsar?: (f: FilaPadron) => void }) {
  const dig = rnc.replace(/\D/g, ''), [f, setF] = useState<FilaPadron | null>(null);
  useEffect(() => {
    setF(null);
    if (dig.length !== 9 && dig.length !== 11) return;
    let vivo = true;
    void buscarPadron(dig).then((r) => { if (vivo) setF(r.find((x) => x.rnc === dig) ?? null); });
    return () => { vivo = false; };
  }, [dig]);
  if (!f) return null;
  const activo = !f.estado || f.estado === 'ACTIVO';
  return (
    <div className={cn('flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-xs text-foreground [&>svg]:size-4 [&>svg]:flex-none',
      activo ? 'border-ok/25 bg-ok/8 [&>svg]:text-ok-texto' : 'border-aviso/30 bg-aviso/9 [&>svg]:text-aviso-texto')} role="status">
      <Icono n={activo ? 'badge-check' : 'triangle-alert'} />
      <span className="grid min-w-0 flex-1 basis-48"><b className="wrap-anywhere">{f.nombre}</b>
        <small className="text-muted-foreground">Padrón DGII · {[f.estado || 'Sin estado', f.regimen, f.actividad].filter(Boolean).join(' · ')}</small></span>
      {onUsar && <Boton variante="ghost" tamano="sm" onClick={() => onUsar(f)}>Usar estos datos</Boton>}
    </div>
  );
}
