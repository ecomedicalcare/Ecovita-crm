import type { GuardarPlantillaDoc, PlantillaDocFila } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** doc-1: plantillas del motor de documentos (solo el superadmin mientras está en prueba). */
export const CLAVE_DOC = '/api/documentos/listar?tipo=certificado';
export const listar = () => api<{ rows: PlantillaDocFila[] }>(CLAVE_DOC);

type Resp = { ok: true; plantilla: PlantillaDocFila; msg: string };
const enviar = async <T>(accion: string, cuerpo: unknown) => {
  const r = await api<T>(`/api/documentos/${accion}`, { method: 'POST', body: JSON.stringify(cuerpo) });
  invalidar('/api/documentos/');
  return r;
};
export const guardarPlantilla = (p: GuardarPlantillaDoc) => enviar<Resp>('guardar', p);
export const publicarPlantilla = (id: number) => enviar<Resp>('publicar', { id });
