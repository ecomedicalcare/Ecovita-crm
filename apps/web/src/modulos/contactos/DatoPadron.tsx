import { useEffect, useState } from 'react';
import { Boton, Icono } from '@/kit';
import { api } from '@/lib/api';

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
    <div className={`ct-padron${activo ? '' : ' is-mal'}`} role="status">
      <Icono n={activo ? 'badge-check' : 'triangle-alert'} />
      <span><b>{f.nombre}</b><small>Padrón DGII · {[f.estado || 'Sin estado', f.regimen, f.actividad].filter(Boolean).join(' · ')}</small></span>
      {onUsar && <Boton variante="ghost" tamano="sm" onClick={() => onUsar(f)}>Usar estos datos</Boton>}
    </div>
  );
}
