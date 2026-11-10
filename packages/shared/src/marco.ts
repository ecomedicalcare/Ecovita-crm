/**
 * Datos del marco (barra lateral y, en kit-3c, header): equivalen a obtenerDatosClinicaSidebar(),
 * obtenerContadoresSidebar() y obtenerFotoPerfilUsuarioActual() de includes/sidebar.php y permisos.php del CRM.
 */

/** Marca de la clínica (Configuraciones › Clínica). Rutas relativas al CRM PHP: se muestran con urlCrm(). */
export interface DatosClinica {
  nombreCom: string;
  rnc: string;
  logoSidebar: string;
  logoSidebarBlanco: string;
  logoColapsado: string;
  logoColapsadoBlanco: string;
  logoSidebarAncho: number;
  logoSidebarAlto: number;
  logoColapsadoAncho: number;
  logoColapsadoAlto: number;
}

/** Contadores del menú lateral, con las mismas claves que $sb en el CRM. */
export const CLAVES_CONTADORES = [
  'citas_pendientes_hoy', 'pacientes_nuevos', 'medicos_activos', 'cert_semana', 'ind_hoy', 'vad_total', 'hc_semana',
  'facturas_hoy', 'pacs_sin_informe', 'pacs_urgentes', 'papelera_total', 'inv_agotados', 'inv_criticos', 'inv_total',
  'eval_hoy', 'docs_legales_hoy', 'notas_evol_hoy', 'citas_sin_cobrar_hoy', 'gastos_pendientes', 'tareas_hoy',
  'tareas_vencidas',
] as const;
export type ClaveContador = (typeof CLAVES_CONTADORES)[number];
export type ContadoresMenu = Record<ClaveContador, number>;

export interface DatosMarco {
  clinica: DatosClinica;
  contadores: ContadoresMenu;
  /** Foto del usuario conectado (admin_users.foto_perfil) o el avatar de su rol; '' = solo iniciales. */
  foto: string;
}
