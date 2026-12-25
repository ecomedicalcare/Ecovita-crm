import type { FirmaConsultaHc } from '@ecovita/shared';
import { uno } from '@/lib/pg';
import { cfgBool } from '../acceso/config';
import { comoDataUri } from '../docmed/archivo';

/**
 * Firma y sello del médico al pie del PDF de una sola consulta, como hc-exportar-pdf.php ($sola): solo si está
 * encendido Configuraciones › Historia Clínica › «Firma y sello del médico en la nota de consulta» (hc_pdf_firma_digital).
 * Viajan incrustadas (data URI): la ruta de la firma nunca sale (auditoría R-01). Solo de consultas cerradas: un borrador
 * no está firmado y su firma no se entrega.
 */
export async function firmaConsulta(id: number): Promise<FirmaConsultaHc | null> {
  if (!id || !(await cfgBool('hc_pdf_firma_digital', true))) return null;
  const r = await uno<{ firma: string | null; sello: string | null; nombre: string; exequatur: string }>(`SELECT m.firma, m.sello,
      trim(concat_ws(' ', m.nombre, m.apellido)) AS nombre, coalesce(m.exequatur, '') AS exequatur
    FROM clinico.hc_consultas c JOIN clinico.medicos m ON m.id = c.medico_id WHERE c.id = :id AND c.estado = 'cerrada' AND c.deleted_at IS NULL`, { id });
  if (!r) return null;
  const img = async (p: string | null) => { const d = await comoDataUri(p); return d && /^data:image\/(png|jpe?g)/.test(d) ? d : null; };
  return { firma: await img(r.firma), sello: await img(r.sello), medico: r.nombre, exequatur: r.exequatur };
}
