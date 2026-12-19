import { useState } from 'react';
import { LADOS_PACS, LADO_PACS, esLadoPacs, type EstudioPacs } from '@ecovita/shared';
import { toast } from '@/kit';
import * as api from '../api';

/**
 * pacs-m1 · PAC-7 (Carlos, 19-dic-2026): el lado del estudio en «Datos del estudio». Se cambia mientras el informe no está
 * firmado; firmado, solo se lee (la API también lo bloquea). Vacío = no aplica.
 */
export function CampoLado({ e, editable, cambio }: { e: EstudioPacs; editable: boolean; cambio: () => void }) {
  const [ocupado, setOcupado] = useState(false);
  if (!editable) return <b>{e.lado ? LADO_PACS[e.lado].l : <span className="ck-muted">No aplica</span>}</b>;
  const poner = async (v: string) => {
    setOcupado(true);
    try {
      const r = await api.enviar<{ ok: boolean; msg?: string }>('lado', { estudio_id: e.id, lado: esLadoPacs(v) ? v : null });
      toast('ok', r.msg ?? 'Lado guardado.'); cambio();
    } catch (x) { toast('error', (x as Error).message); } finally { setOcupado(false); }
  };
  return (
    <select className="ck-select" aria-label="Lado del estudio" disabled={ocupado} value={e.lado ?? ''} onChange={(x) => void poner(x.target.value)}>
      <option value="">No aplica</option>{LADOS_PACS.map((l) => <option key={l} value={l}>{LADO_PACS[l].l}</option>)}
    </select>
  );
}
