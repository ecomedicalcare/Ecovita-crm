import { useState } from 'react';
import { LADOS_PACS, LADO_PACS, esLadoPacs, type EstudioPacs } from '@ecovita/shared';
import { Seleccion, toast } from '@/kit';
import * as api from '../api';

/**
 * pacs-m1 · PAC-7 (Carlos, 19-dic-2026): el lado del estudio en «Datos del estudio». Se cambia mientras el informe no está
 * firmado; firmado, solo se lee (la API también lo bloquea). Vacío = no aplica.
 */
const NO = 'no_aplica';

export function CampoLado({ e, editable, cambio }: { e: EstudioPacs; editable: boolean; cambio: () => void }) {
  const [ocupado, setOcupado] = useState(false);
  if (!editable) return e.lado ? <>{LADO_PACS[e.lado].l}</> : <span className="text-muted-foreground">No aplica</span>;
  const poner = async (v: string) => {
    setOcupado(true);
    try {
      const r = await api.enviar<{ ok: boolean; msg?: string; aviso?: string | null }>('lado', { estudio_id: e.id, lado: esLadoPacs(v) ? v : null });
      toast('ok', r.msg ?? 'Lado guardado.'); if (r.aviso) toast('warn', r.aviso); cambio();
    } catch (x) { toast('error', (x as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Seleccion aria-label="Lado del estudio" deshabilitada={ocupado} valor={e.lado ?? NO} onCambiar={(v) => void poner(v === NO ? '' : v)}
      opciones={[{ valor: NO, etiqueta: 'No aplica' }, ...LADOS_PACS.map((l) => ({ valor: l, etiqueta: LADO_PACS[l].l }))]} />
  );
}
