import type { PrellenarDocs, DocEditar, DocFila, ExpedienteDocs, MedVademecum, OpcionesDocs, PacienteDocsFila, PaginaDocs, PdfDoc, ResumenDocs, TipoDoc, VersionDoc } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';
import { toast } from '@/kit';
import { abrirEspera, escribirDoc } from '@/lib/ventanaDoc';

/** Recetas y Órdenes (indicaciones-actions.php → /api/docmed/:accion). */
const B = '/api/docmed/';
export type Ambito = 'recetas' | 'ordenes';
export interface FiltrosDocs { tipo: string; q: string; medico: number; desde: string; hasta: string; vig: string }
export const FILTROS0: FiltrosDocs = { tipo: '', q: '', medico: 0, desde: '', hasta: '', vig: '' };
const qs = (o: Record<string, string | number | null | undefined>) =>
  new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v !== 0 && v != null).map(([k, v]) => [k, String(v)])).toString();

export const CLAVE_OPC = `${B}opciones`;
export const opciones = () => api<OpcionesDocs>(CLAVE_OPC);
export const claveResumen = (a: Ambito) => `${B}resumen?ambito=${a}`;
export const resumen = (k: string) => api<ResumenDocs>(k);
export const claveLista = (vista: 'documentos' | 'pacientes', a: Ambito, f: FiltrosDocs, page: number) => `${B}${vista}?${qs({ ambito: a, ...f, page })}`;
export const listaDocs = (k: string) => api<PaginaDocs<DocFila>>(k);
export const listaPacientes = (k: string) => api<PaginaDocs<PacienteDocsFila>>(k);
export const claveExp = (pid: number, a: Ambito) => `${B}expediente?pid=${pid}&ambito=${a}`;
export const expediente = (k: string) => api<ExpedienteDocs>(k);
export const documento = (id: number) => api<DocEditar>(`${B}documento?id=${id}`, { cache: 'no-store' });
export const claveVersiones = (id: number) => `${B}versiones?id=${id}`;
export const versiones = (k: string) => api<{ rows: VersionDoc[] }>(k);
export const buscarPacientes = (q: string) => api<{ rows: { id: number; nombre: string; apellido: string; cedula: string; sexo: string | null; edad: number | null; n_docs: number }[] }>(`${B}buscar_pacientes?${qs({ q })}`).then((r) => r.rows);
export const buscarMeds = (q: string) => api<{ rows: MedVademecum[] }>(`${B}buscar_meds?${qs({ q })}`).then((r) => r.rows);
export const papelera = (a: Ambito) => api<{ rows: { id: number; numero: string; tipo: string; fecha: string; motivo: string | null; borrado: string; por: string | null; paciente: string }[] }>(`${B}papelera?ambito=${a}`, { cache: 'no-store' }).then((r) => r.rows);

export const idsFiltro = (a: Ambito, f: FiltrosDocs) => api<{ ids: number[]; total: number }>(`${B}ids?${qs({ ambito: a, ...f })}`, { cache: 'no-store' });
export const prellenar = (q: string) => api<PrellenarDocs>(`${B}prellenar?${q}`, { cache: 'no-store' });

export async function enviar<T = { ok: true; msg: string }>(accion: string, datos: Record<string, unknown>): Promise<T> {
  const r = await api<T>(`${B}${accion}`, { method: 'POST', body: JSON.stringify(datos) });
  invalidar(B);
  return r;
}

/** Abre el documento (o varios) en una pestaña con el mismo diseño del PDF del CRM, listo para imprimir o guardar. */
export async function abrirPdf(ids: number[], contar = true, abierta?: Window | null) {
  const v = abierta === undefined ? abrirEspera() : abierta;
  if (!v) return toast('warn', 'El navegador bloqueó la ventana: permite las ventanas emergentes para ver el PDF.');
  try {
    const [{ docReceta }, ...docs] = await Promise.all([import('./diseno/documento'), ...ids.map((id) => api<PdfDoc>(`${B}pdf?id=${id}${contar ? '' : '&contar=0'}`, { cache: 'no-store' }))]);
    escribirDoc(v, await docReceta(docs as PdfDoc[]));
    invalidar(B);
  } catch (e) { v.close(); toast('error', e instanceof Error ? e.message : 'No se pudo abrir el documento.'); }
}

export const tipoDe = (tipos: TipoDoc[], k: string) => tipos.find((t) => t.clave === k) ?? tipos.find((t) => t.clave === 'general')!;
