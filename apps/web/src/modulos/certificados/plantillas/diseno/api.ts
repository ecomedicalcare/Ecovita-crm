import type { GuardarPlantillaDoc, PdfCert, PlantillaDocFila } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** doc-2: el diseño de los certificados (motor de documentos) y el interruptor «Usar el diseño nuevo». */
export const CLAVE_DIS = '/api/documentos/listar?tipo=certificado';
export const listarDisenos = () => api<{ rows: PlantillaDocFila[] }>(CLAVE_DIS);
export const claveEstado = (idioma: string) => `/api/certificados/diseno?idioma=${encodeURIComponent(idioma)}`;
export const estadoDiseno = (idioma: string) => api<{ activo: boolean; ejemplo: PdfCert }>(claveEstado(idioma));

type Resp = { ok: true; plantilla: PlantillaDocFila; msg: string };
const enviar = async <T>(accion: string, cuerpo: unknown) => {
  const r = await api<T>(`/api/documentos/${accion}`, { method: 'POST', body: JSON.stringify(cuerpo) });
  invalidar('/api/documentos/');
  return r;
};
export const guardarDiseno = (p: GuardarPlantillaDoc) => enviar<Resp>('guardar', p);
export const publicarDiseno = (id: number) => enviar<Resp>('publicar', { id });
export async function ponerActivo(activo: boolean) {
  const r = await api<{ ok: true; activo: boolean; msg: string }>('/api/certificados/diseno', { method: 'POST', body: JSON.stringify({ activo }) });
  invalidar('/api/certificados/diseno');
  return r;
}
