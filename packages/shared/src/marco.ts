/**
 * Datos del marco (barra lateral y, en kit-3c, header): equivalen a obtenerDatosClinicaSidebar,
 * obtenerContadoresSidebar y obtenerFotoPerfilUsuarioActual de includes/sidebar.php y permisos.php del CRM.
 */

/** Marca de la clínica (Configuraciones › Clínica). Rutas relativas al CRM PHP: se muestran con urlCrm. */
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
  /** logo-3: grupos, medida y posición del logo en los documentos. */
  identidad: import('./identidad.js').IdentidadDocs;
}

/** Contadores del menú lateral, con las mismas claves que $sb en el CRM. */
export const CLAVES_CONTADORES = [
  'citas_pendientes_hoy', 'pacientes_nuevos', 'medicos_activos', 'cert_semana', 'ind_hoy', 'rec_hoy', 'ord_hoy', 'vad_total', 'hc_semana',
  'facturas_hoy', 'pacs_sin_informe', 'pacs_urgentes', 'pacs_criticos', 'pacs_criticos_vencidos', 'papelera_total', 'inv_agotados', 'inv_criticos', 'inv_total',
  'eval_hoy', 'docs_legales_hoy', 'notas_evol_hoy', 'citas_sin_cobrar_hoy', 'gastos_pendientes', 'tareas_hoy',
  'tareas_vencidas', 'conversaciones_pendientes',
] as const;
export type ClaveContador = (typeof CLAVES_CONTADORES)[number];
export type ContadoresMenu = Record<ClaveContador, number>;

export interface DatosMarco {
  clinica: DatosClinica;
  pie: DatosPie;
  contadores: ContadoresMenu;
  /** Foto del usuario conectado (admin_users.foto_perfil) o el avatar de su rol; '' = solo iniciales. */
  foto: string;
  /** hub-3: proveedores de SMS / WhatsApp / correo sin cuota (solo para quien configura las notificaciones). */
  avisosCuota?: import('./comunicacion-proveedores.js').AvisoCuota[];
  /** fin-2: secuencias de comprobantes por agotarse o vencer (quien configura Finanzas › Comprobantes). */
  avisosNcf?: import('./finanzas-ncf.js').AvisoNcf[];
  /** pos-4: equipos del POS con ventas sin subir o rechazadas. */
  avisosPos?: { id: number; nombre: string; pendientes: number; desde: string | null; revisar: number }[];
  /** pon-4b: tardanzas, faltas y jornadas incompletas (quien gestiona el ponche). */
  avisosPonche?: import('./nomina-asistencia.js').AvisoPonche[];
  /** hon-2a (A4): cobro doble o citas sin enviar a la ARS, para quien gestiona los honorarios */
  avisosHonorarios?: import('./honorarios-ars.js').AvisoHonorario[];
  /** eco-15: a quién no le sirvió un recorrido (solo superadministrador). */
  avisosRecorridos?: import('./eco-recorridos.js').AvisoRecorrido[];
}

/** Marca de la clínica para el pie y el menú de usuario = crmClinica de includes/crm-shell.php. */
export interface DatosPie {
  /** Nombre comercial o, si no hay, el nombre de la clínica (crmClinica('marca')). */
  marca: string;
  slogan: string;
  rnc: string;
  telefono: string;
  email: string;
  /** Logo colapsado o, si no hay, el logo (ruta del CRM, se muestra con urlCrm). */
  logo: string;
}
