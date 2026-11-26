import { toast } from '@/kit';

/**
 * PDF de lo ya migrado, abiertos desde la ficha del paciente con el generador de cada módulo (auditoría etapa 0 H1:
 * antes iban a los *-pdf.php del CRM). Se cargan al pulsar para no sumar peso a la ficha.
 */
const fallo = (e: unknown) => toast('error', e instanceof Error ? e.message : 'No se pudo abrir el PDF.');
export const pdfEval = (id: number) => void import('../../evaluaciones/pdf/archivo').then((m) => m.verPdf(() => m.cargarDoc(id))).catch(fallo);
export const pdfPacs = (id: number) => void import('../../pacs/pdf').then((m) => m.verPdf(id)).catch(fallo);
export const pdfInd = (id: number) => void import('../../docmed/api').then((m) => m.abrirPdf([id])).catch(fallo);
export const pdfHc = (pid: number) => void import('../../historia/api').then((m) => m.pdf(pid)).catch(fallo);
