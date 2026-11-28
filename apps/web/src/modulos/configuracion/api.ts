import type { AjustesClinica, AjustesTurnos, CentroCfg, DatosClinicaCfg, DatosHorarios, DatosSeccionCfg, DatosTurnos, ImagenClinica, PedidoHorarios } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Configuraciones (configuracion.php + configuracion-actions.php del CRM) → /api/configuracion/:accion. */
export const CLAVE_CENTRO = '/api/configuracion/centro';
export const CLAVE_CLINICA = '/api/configuracion/clinica';
export const centro = () => api<CentroCfg>(CLAVE_CENTRO, { cache: 'no-store' });
export const clinica = () => api<DatosClinicaCfg>(CLAVE_CLINICA, { cache: 'no-store' });

/** Lo que muestra la clínica en otros lados (menú, pie, PDF) se vuelve a pedir. */
function refrescar() {
  invalidar('/api/configuracion'); invalidar('/api/marco');
}
const post = async <T,>(accion: string, cuerpo: unknown) => {
  const r = await api<T>(`/api/configuracion/${accion}`, { method: 'POST', body: JSON.stringify(cuerpo) });
  refrescar();
  return r;
};

export const guardarClinica = (ajustes: Partial<AjustesClinica>) => post<{ mensaje: string; cambios: number }>('guardar_clinica', { ajustes });
export const quitarImagen = (clave: ImagenClinica) => post<{ mensaje: string }>('quitar_imagen', { clave });
export const selloLegal = (mostrar: boolean, mm: number) => post<{ mensaje: string }>('sello_legal', { mostrar, mm });
export const deshacer = (id: number) => post<{ mensaje: string }>('deshacer', { id });

/**
 * Achica la imagen en el navegador antes de subirla (como Ítems y Empresas): PNG para conservar la transparencia de
 * logos, firma y sello; lado mayor `max` px.
 */
export async function aBase64(f: File | Blob, max = 1200): Promise<string> {
  const bm = await createImageBitmap(f);
  const k = Math.min(1, max / Math.max(bm.width, bm.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bm.width * k)); c.height = Math.max(1, Math.round(bm.height * k));
  c.getContext('2d')!.drawImage(bm, 0, 0, c.width, c.height);
  bm.close();
  return c.toDataURL('image/png').split(',')[1]!;
}
export async function subirImagen(clave: ImagenClinica, f: File | Blob, max = 1200) {
  if (f instanceof File && !f.type.startsWith('image/')) throw new Error('Elige una imagen (PNG, JPG o WEBP).');
  return post<{ imagen: string; mensaje: string }>('subir_imagen', { clave, b64: await aBase64(f, max) });
}

// ── Horarios y feriados ──
export const CLAVE_HORARIOS = '/api/configuracion/horarios';
export const horarios = () => api<DatosHorarios>(CLAVE_HORARIOS, { cache: 'no-store' });
export const guardarHorarios = (p: PedidoHorarios) => post<{ mensaje: string }>('guardar_horarios', p);

// ── Pantalla de turnos ──
export const CLAVE_TURNOS = '/api/configuracion/turnos';
export const turnos = () => api<DatosTurnos>(CLAVE_TURNOS, { cache: 'no-store' });
export const guardarTurnos = (ajustes: Partial<AjustesTurnos>) => post<{ mensaje: string }>('guardar_turnos', { ajustes });
export const logoTurnos = async (f: File | null) => post<{ imagen: string | null; mensaje: string }>('logo_turnos', f ? { b64: await aBase64(f, 1200) } : { quitar: true });
export const enlaceTurnos = () => post<{ token: string; msg: string }>('enlace_turnos', {});
export const pruebaTurnos = () => post<{ msg: string }>('prueba_turnos', {});

// ── Secciones de ajustes (Historia Clínica, Nota de Evolución…) ──
export const claveSeccion = (tab: string) => `/api/configuracion/seccion?tab=${tab}`;
export const seccion = (tab: string) => api<DatosSeccionCfg>(claveSeccion(tab), { cache: 'no-store' });
export const guardarSeccion = (tab: string, ajustes: Record<string, unknown>) => post<{ mensaje: string }>('guardar_seccion', { tab, ajustes });

/** Seguridad y accesos (solo superadministrador): monitor en vivo y sus acciones (seguridad-monitor.php). */
export const CLAVE_MONITOR = '/api/configuracion/monitor_seguridad';
export const monitorSeg = () => api<import('@ecovita/shared').MonitorSeg>(CLAVE_MONITOR, { cache: 'no-store' });
export const accionSeg = (accion: 'desbloquear' | 'cerrar_sesion' | 'cerrar_sesiones_usuario', id: number | string) =>
  api<{ success: boolean; mensaje?: string; error?: string }>('/api/configuracion/accion_seguridad', { method: 'POST', body: JSON.stringify({ accion, id }) });

/** Communication Hub: probar un canal (correo, WhatsApp o SMS) con diagnóstico si falla. */
export const probarCanal = (canal: 'email' | 'whatsapp' | 'sms', para = '') =>
  api<{ ok: boolean; error?: string; detalle?: string }>('/api/configuracion/probar_canal', { method: 'POST', body: JSON.stringify({ canal, para }) });

/** hub-2: panel de envíos, verificar WhatsApp, estado de Brevo y la prueba del resumen diario. */
export const claveEnvios = (canal: string) => `/api/configuracion/envios_hub?canal=${canal}`;
export const envios = (canal: string) => api<import('@ecovita/shared').EnviosHub>(claveEnvios(canal), { cache: 'no-store' });
export const verificarWhatsapp = () => api<{ ok: boolean; error?: string; detalle?: string }>('/api/configuracion/verificar_whatsapp', { method: 'POST', body: '{}' });
export const CLAVE_BREVO = '/api/configuracion/estado_brevo';
export const estadoBrevo = () => api<import('@ecovita/shared').EstadoBrevo>(CLAVE_BREVO, { cache: 'no-store' });
export const probarResumen = () => api<{ ok: boolean; cantidad: number; enviados: string[]; errores: string[]; msg: string }>('/api/configuracion/probar_resumen', { method: 'POST', body: '{}' });

/** hub-3: proveedores por canal con cambio automático. */
export const claveProveedores = (canal: string) => `/api/configuracion/proveedores?canal=${canal}`;
export const proveedores = (canal: string) => api<import('@ecovita/shared').EstadoCanal>(claveProveedores(canal), { cache: 'no-store' });
export const probarProveedor = (canal: string, slot: number, para: string) =>
  api<{ ok: boolean; error?: string; detalle?: string }>('/api/configuracion/probar_proveedor', { method: 'POST', body: JSON.stringify({ canal, slot, para }) });
export const reactivarProveedor = (canal: string, slot: number) => api<{ mensaje: string }>('/api/configuracion/reactivar_proveedor', { method: 'POST', body: JSON.stringify({ canal, slot }) });

/** Finanzas (fin-1): catálogo de impuestos y retenciones. */
export const CLAVE_IMPUESTOS = '/api/configuracion/impuestos';
export const impuestos = () => api<{ impuestos: import('@ecovita/shared').Impuesto[] }>(CLAVE_IMPUESTOS, { cache: 'no-store' });
export const guardarImpuesto = (f: Record<string, unknown>) => api<{ mensaje: string; id: number }>('/api/configuracion/guardar_impuesto', { method: 'POST', body: JSON.stringify(f) });
export const accionImpuesto = (id: number, accion: string, valor?: boolean) => api<{ mensaje: string }>('/api/configuracion/accion_impuesto', { method: 'POST', body: JSON.stringify({ id, accion, valor }) });

/** Finanzas (fin-2): comprobantes NCF / e-NCF. */
export const CLAVE_NCF = '/api/configuracion/ncf';
export const ncf = () => api<import('@ecovita/shared').DatosNcf>(CLAVE_NCF, { cache: 'no-store' });
const postNcf = <T,>(a: string, b: unknown) => api<T>(`/api/configuracion/${a}`, { method: 'POST', body: JSON.stringify(b) });
export const guardarNcf = (f: Record<string, unknown>) => postNcf<{ mensaje: string }>('ncf_guardar', f);
export const accionNcf = (id: number, accion: 'alternar' | 'eliminar') => postNcf<{ mensaje: string }>('ncf_accion', { id, accion });
export const tipoNcf = (id: number, activo: boolean) => postNcf<{ mensaje: string }>('ncf_tipo', { id, activo });
export const anularNcf = (f: Record<string, unknown>) => postNcf<{ mensaje: string }>('ncf_anular', f);

/** fac-1: sucursales, tipos de vendedor y vendedores. */
export const CLAVE_SUCURSALES = '/api/configuracion/sucursales';
export const sucursales = () => api<import('@ecovita/shared').DatosSucursales>(CLAVE_SUCURSALES, { cache: 'no-store' });
export const guardarSuc = (que: 'sucursal' | 'tipo_vendedor' | 'vendedor', f: Record<string, unknown>) => postNcf<{ mensaje: string }>(`${que}_guardar`, f);
export const accionSuc = (que: 'sucursal' | 'tipo' | 'vendedor', id: number, accion: 'alternar' | 'eliminar') => postNcf<{ mensaje: string }>('sucursales_accion', { que, id, accion });

// ── Salas y equipos (ag-1c parte 2) ──
export const CLAVE_RECURSOS = '/api/configuracion/recursos';
export const recursos = () => api<import('@ecovita/shared').RecursoAgenda[]>(CLAVE_RECURSOS, { cache: 'no-store' });
export const guardarRecurso = (r: Partial<import('@ecovita/shared').RecursoAgenda>) => post<{ id: number; mensaje: string }>('recurso_guardar', r);
