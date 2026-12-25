import type { FilaNomina, PortalCertificado, PortalDinero, PortalEmpleados, PortalNominaEnviada, PortalYo } from '@ecovita/shared';
import { api, ErrorApi } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/**
 * Llamadas del portal de la empresa (empresas-7). Van con la cookie del portal, nunca con la sesión del CRM: por eso sin
 * reintento de refresco (un 401 aquí es «pide un enlace nuevo», no «vuelve a iniciar sesión en el CRM»).
 */
const B = '/api/portal-empresa/';
const leer = <T,>(ruta: string) => api<T>(ruta, { cache: 'no-store' }, false);
const post = <T,>(accion: string, cuerpo: unknown = {}) => api<T>(`${B}${accion}`, { method: 'POST', body: JSON.stringify(cuerpo) }, false);

export const claveYo = `${B}yo`;
/** null = sin sesión del portal (el enlace venció o se cerró): la página vuelve a «Entrar». */
export const yo = () => leer<PortalYo>(claveYo).catch((e) => { if (e instanceof ErrorApi && e.status === 401) return null; throw e; });
export const claveEmpleados = (s: URLSearchParams) => `${B}empleados${s.size ? `?${s}` : ''}`;
export const empleados = (s: URLSearchParams) => leer<PortalEmpleados>(claveEmpleados(s));
export const claveDinero = `${B}dinero`;
export const dinero = () => leer<PortalDinero>(claveDinero);
export const claveNominas = `${B}nominas`;
export const nominas = () => leer<PortalNominaEnviada[]>(claveNominas);
export const certificado = (id: number) => leer<PortalCertificado>(`${B}certificado?id=${id}`);

export const entrar = (correo: string) => post<{ mensaje: string }>('entrar', { correo });
export const canjear = (token: string) => post<{ ok: true }>('canjear', { token });
export const salir = () => post<{ ok: true }>('salir').finally(() => invalidar(B));
export const enviarNomina = async (d: { archivo: string; filas: FilaNomina[] }) => {
  const r = await post<{ mensaje: string }>('nomina', d);
  invalidar(claveNominas);
  return r;
};
