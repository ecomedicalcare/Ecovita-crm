/**
 * Bitácora (Ver logs del CRM: ver-logs.php + logs-data.php) como pestaña de Seguridad y accesos (Carlos, 24-nov-2026):
 * la auditoría única de Ecognia (sistema.auditoria). Categorías iguales a lgCategoria del CRM.
 */
export const CAT_BITACORA = {
  critica: ['elimin', 'borr', 'delete', 'anul', 'desactiv', 'permis', 'password', 'contras', 'reset', 'revoc', 'bloque', 'papelera', 'fallid', 'intento', 'vaciar', 'rol_', 'purga'],
  seguridad: ['login', 'logout', 'sesion', 'sesión', '2fa', 'autentic', 'token', 'dispositivo', 'denegado'],
  cambio: ['crea', 'nuev', 'agreg', 'regist', 'edit', 'actualiz', 'modific', 'guard', 'finaliz', 'firm', 'emit', 'cancel', 'confirm', 'complet', 'import', 'envi', 'restaur', 'renov', 'asign', 'sube', 'subir', 'cargar', 'cfg:', 'cambi', 'deshac'],
  consulta: ['acces', 'consult', 'abrir', 'listar', 'buscar', 'export', 'descarg', 'imprim', 'pdf', 'excel', 'csv', 'ver_', 'ficha'],
} as const;
export type CatBitacora = keyof typeof CAT_BITACORA | 'otro';
export const CAT_INFO: Record<CatBitacora, [etiqueta: string, color: string, icono: string]> = {
  critica: ['Críticas', '#dc2626', 'triangle-alert'], seguridad: ['Seguridad', '#7c3aed', 'shield-check'], cambio: ['Cambios', '#2563eb', 'pencil'],
  consulta: ['Consultas', '#0d9488', 'eye'], otro: ['Otras', '#64748b', 'dot'],
};
export function catBitacora(accion: string): CatBitacora {
  const a = accion.toLowerCase();
  for (const k of ['critica', 'seguridad', 'cambio', 'consulta'] as const) if (CAT_BITACORA[k].some((x) => a.includes(x))) return k;
  return 'otro';
}
export const RANGOS_BITACORA = { hoy: 'Hoy', '7d': '7 días', '30d': '30 días', mes: 'Este mes', '90d': '90 días', todo: 'Todo', custom: 'Elegir fechas' } as const;
export type RangoBitacora = keyof typeof RANGOS_BITACORA;
export interface FiltrosBitacora { rango: RangoBitacora; desde: string; hasta: string; usuario: string; modulo: string; accion: string; cat: string; q: string; page: number;
  /** Cursor de la última fila de la página anterior (`creado_en|id`): la página siguiente se lee por índice (arq-3, D3). */
  tras?: string }
export interface FilaBitacora { id: number; fecha: string; uid: number | null; usuario: string; rol: string; modulo: string; accion: string; descripcion: string; ip: string; cat: CatBitacora; cambios: boolean }
export interface DatosBitacora {
  rango: { desde: string; hasta: string; dias: number };
  kpis: Record<'total' | 'usuarios' | 'criticas' | 'logins' | 'fallidos' | 'ips', { v: number; delta: number | null }>;
  serie: { d: string; critica: number; seguridad: number; cambio: number; consulta: number; otro: number }[];
  modulos: { k: string; n: number }[];
  top: { id: number; nombre: string; n: number; crit: number }[];
  opciones: { modulos: string[]; acciones: string[]; usuarios: { id: number; nombre: string }[] };
  items: FilaBitacora[]; total: number; page: number; pages: number;
  /** Cursor para pedir la página siguiente (`tras`); vacío en la última. */
  sig: string;
}
export interface DetalleBitacora extends FilaBitacora { agente: string; referencia: number | null; antes: unknown; despues: unknown }
