import type { MedicoCert, PacienteCert } from '@ecovita/shared';

/** Ventanas del módulo (las monta Host una vez): emitir/editar/renovar, traducir, dashboard y ZIP, desde la lista o el detalle. */
/** con-4: el certificado sale de una consulta; paciente y médico son los de ella. */
export interface ConsultaCert { id: number; medico: MedicoCert; paciente: PacienteCert; dx: string }
export type PedidoCert = { modo: 'nuevo'; pid?: number | null; consulta?: ConsultaCert } | { modo: 'editar'; id: number } | { modo: 'renovar'; id: number; numero: string };
const emitir = (n: string, detail: unknown) => window.dispatchEvent(new CustomEvent(n, { detail }));
export const abrirCert = (p: PedidoCert) => emitir('cx-cert', p);
export const abrirTraducir = (id: number) => emitir('cx-traducir', id);
export const abrirDashboard = () => emitir('cx-dash', null);
/** `ids` = selección; sin ids pregunta «¿Qué certificados incluir?» (activos / vencidos / anulados / todos). */
export const abrirZip = (ids: number[] | null) => emitir('cx-zip', ids);
