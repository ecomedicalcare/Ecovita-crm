import { useState } from 'react';
import type { ResumenAgenda } from '@ecovita/shared';
import { Boton, toast } from '@/kit';
import { Campo } from '@/components/ecognia/Campos';
import { ErrorApi } from '@/lib/api';
import { invalidar } from '@/lib/consulta';
import { exportarResumenPdf, guardarMetaResumen } from '../api';
import { dinero } from '../util';

/**
 * Pie del panel «Resumen» (tanda L, 29-dic-2026): «Descargar PDF», que queda en la bitácora, y la meta de citas por día que
 * dibuja la línea en la gráfica (solo quien entra a Configuraciones la cambia).
 */
export function PieResumen({ r, periodo, medico }: { r: ResumenAgenda; periodo: string; medico: number }) {
  const [meta, setMeta] = useState(String(r.meta_dia || ''));
  const [ocupado, setOcupado] = useState<'' | 'pdf' | 'meta'>('');
  const cambio = (Number(meta) || 0) !== r.meta_dia;
  const pdf = async () => {
    setOcupado('pdf');
    try {
      const cli = await exportarResumenPdf(r.desde, r.hasta, medico);
      const { pdfResumen } = await import('./pdfResumen');
      await pdfResumen(r, cli, periodo, dinero);
    } catch (e) {
      toast('error', e instanceof ErrorApi ? e.message : 'No se pudo descargar el PDF.');
    } finally {
      setOcupado('');
    }
  };
  const guardar = async () => {
    setOcupado('meta');
    try {
      const x = await guardarMetaResumen(Math.max(0, Math.round(Number(meta) || 0)));
      toast('ok', x.msg);
      invalidar('/api/agenda/resumen');
    } catch (e) {
      toast('error', e instanceof ErrorApi ? e.message : 'No se pudo guardar la meta.');
    } finally {
      setOcupado('');
    }
  };
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      {r.puede_meta && (
        <label className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span className="whitespace-nowrap">Meta de citas por día</span>
          <Campo
            className="w-24 flex-none"
            inputMode="numeric"
            placeholder="Sin meta"
            value={meta}
            onChange={(e) => setMeta(e.target.value.replace(/\D/g, '').slice(0, 4))}
          />
          {cambio && (
            <Boton variante="soft" ocupado={ocupado === 'meta'} onClick={() => void guardar()}>
              Guardar meta
            </Boton>
          )}
        </label>
      )}
      <Boton className="w-auto flex-none" icono="file-down" ocupado={ocupado === 'pdf'} onClick={() => void pdf()}>
        Descargar PDF
      </Boton>
    </div>
  );
}
