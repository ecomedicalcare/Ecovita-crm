/** Ventanas del módulo (las monta Host una vez): emitir/editar/renovar, traducir, dashboard y ZIP, desde la lista o el detalle. */
export type PedidoCert = { modo: 'nuevo'; pid?: number | null } | { modo: 'editar'; id: number } | { modo: 'renovar'; id: number; numero: string };
const emitir = (n: string, detail: unknown) => window.dispatchEvent(new CustomEvent(n, { detail }));
export const abrirCert = (p: PedidoCert) => emitir('cx-cert', p);
export const abrirTraducir = (id: number) => emitir('cx-traducir', id);
export const abrirDashboard = () => emitir('cx-dash', null);
/** `ids` = selección; sin ids pregunta «¿Qué certificados incluir?» (activos / vencidos / anulados / todos). */
export const abrirZip = (ids: number[] | null) => emitir('cx-zip', ids);
