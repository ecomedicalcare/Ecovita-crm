import type { PermisoPedido } from './permisos.js';

/**
 * Las 8 cifras de la vista aplicaciones (Carlos, 12-dic-2026: «en vez de cambiar utilidad bruta agrega más KPI, como
 * citas de hoy y 3 más»; docs/plan-modo-aplicaciones.md §2). Las 4 de ventas como Kontab y 4 de la clínica. Cada una
 * con su permiso: la API solo calcula y devuelve las que el usuario puede ver.
 */
export type ClaveKpiApps =
  | 'ventas_mes'
  | 'utilidad_mes'
  | 'cobrar_vencido'
  | 'pagar_vencido'
  | 'citas_hoy'
  | 'pacientes_mes'
  | 'pacs_por_informar'
  | 'tareas_vencidas';

export interface DefKpiApps {
  clave: ClaveKpiApps;
  etiqueta: string;
  icono: string;
  permiso: PermisoPedido;
  /** Pantalla que abre la tarjeta. */
  ruta: string;
  /** Monto en RD$ (si no, un conteo). */
  dinero: boolean;
  /** Más es peor (vencidos, atrasos): la nota va en tono de aviso cuando hay algo. */
  malo?: boolean;
}

export const KPIS_APPS: readonly DefKpiApps[] = [
  {
    clave: 'ventas_mes',
    etiqueta: 'Ventas del mes',
    icono: 'trending-up',
    permiso: 'puede_ver_facturas',
    ruta: '/ventas',
    dinero: true,
  },
  {
    clave: 'utilidad_mes',
    etiqueta: 'Utilidad bruta del mes',
    icono: 'chart-pie',
    permiso: 'puede_ver_finanzas',
    ruta: '/reportes',
    dinero: true,
  },
  {
    clave: 'cobrar_vencido',
    etiqueta: 'Por cobrar vencido',
    icono: 'hourglass',
    permiso: 'puede_ver_facturas',
    ruta: '/ventas?vista=por_cobrar',
    dinero: true,
    malo: true,
  },
  {
    clave: 'pagar_vencido',
    etiqueta: 'Por pagar vencido',
    icono: 'triangle-alert',
    permiso: 'puede_ver_contabilidad',
    ruta: '/compras',
    dinero: true,
    malo: true,
  },
  {
    clave: 'citas_hoy',
    etiqueta: 'Citas de hoy',
    icono: 'calendar-days',
    permiso: 'puede_ver_citas',
    ruta: '/agenda',
    dinero: false,
  },
  {
    clave: 'pacientes_mes',
    etiqueta: 'Pacientes nuevos del mes',
    icono: 'user-plus',
    permiso: 'puede_ver_pacientes',
    ruta: '/pacientes',
    dinero: false,
  },
  {
    clave: 'pacs_por_informar',
    etiqueta: 'Estudios por informar',
    icono: 'monitor',
    permiso: 'puede_ver_pacs',
    ruta: '/pacs',
    dinero: false,
    malo: true,
  },
  {
    clave: 'tareas_vencidas',
    etiqueta: 'Tareas vencidas',
    icono: 'list-checks',
    permiso: 'puede_ver_tareas',
    ruta: '/tareas',
    dinero: false,
    malo: true,
  },
];

/** Una cifra: el valor y una línea de apoyo ya calculada («3 facturas», «2 por atender»). */
export interface KpiApps {
  clave: ClaveKpiApps;
  valor: number;
  /** Cuántos documentos o registros hay detrás (para la nota). */
  n?: number;
  /** El mismo valor del mes anterior (solo Ventas del mes), para el cambio. */
  previo?: number;
}

/**
 * Primeros pasos de la empresa en la vista aplicaciones (map-2, plan-modo-aplicaciones.md §2): salen solo mientras falten
 * y solo a quien puede hacerlos. Mi empresa (nombre y RNC), el primer paciente, la primera factura e invitar al equipo.
 */
export type ClavePasoApps = 'empresa' | 'paciente' | 'factura' | 'equipo';
export const PASOS_APPS: readonly { clave: ClavePasoApps; texto: string; icono: string; permiso: PermisoPedido; ruta: string }[] = [
  { clave: 'empresa', texto: 'Completa los datos de tu empresa', icono: 'building-2', permiso: 'puede_ver_configuracion', ruta: '/configuracion/empresa?s=datos' },
  { clave: 'paciente', texto: 'Registra tu primer paciente', icono: 'user-plus', permiso: 'puede_crear_pacientes', ruta: '/pacientes/nuevo' },
  { clave: 'factura', texto: 'Emite tu primera factura', icono: 'receipt', permiso: 'puede_crear_facturas', ruta: '/ventas/nueva' },
  { clave: 'equipo', texto: 'Invita a tu equipo', icono: 'users', permiso: 'puede_gestionar_usuarios', ruta: '/gestionar-usuarios' },
];

export interface RespuestaKpisApps {
  kpis: KpiApps[];
  /** Los primeros pasos que le faltan a la empresa y esta persona puede hacer (vacío cuando ya están todos). */
  pasos?: ClavePasoApps[];
}
