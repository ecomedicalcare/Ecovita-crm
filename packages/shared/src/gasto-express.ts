/**
 * Gasto Express (fin-7b2): registrar un gasto con una foto, un dictado o una línea escrita y que se clasifique solo
 * (mismo flujo de gasto-express.php del CRM). Tipos compartidos entre la API y la pantalla.
 */
export type GxMetodo = 'efectivo' | 'tarjeta' | 'transferencia' | 'cheque' | 'desconocido';
export type GxVia = 'foto' | 'voz' | 'texto';
export type GxCapa = 'historial' | 'regla' | 'diccionario' | 'ia' | 'ninguna';

/** Lo leído del comprobante o del texto (mismo esquema para la IA y para el lector propio). */
export interface GxDatos {
  es_comprobante: boolean; fecha: string; proveedor: string; rnc: string; ncf: string;
  subtotal: number; itbis: number; total: number; metodo_pago: GxMetodo; pendiente: boolean;
  concepto_id: number; descripcion: string; confianza: number;
}
export interface GxClasificacion { concepto_id: number; cuenta_id: number; centro_costo_id: number; capa: GxCapa; motivo: string }
export interface GxConcepto { id: number; nombre: string; cuenta_id: number; usos: number }
export interface GxOrigen { valor: string; tipo: 'caja' | 'banco'; nombre: string; saldo: number }

/** Respuesta de leer / interpretar. fuente: ia | local (lector del CRM) | ninguna (se lee en el teléfono). */
export interface GxLectura {
  token: string | null; fuente: 'ia' | 'local' | 'ninguna'; aviso: string | null;
  datos: GxDatos | null; clasificacion: GxClasificacion | null; origen_sugerido: string | null; duplicado: string | null;
}

export interface GxUltimo { id: number; numero: string; fecha: string; proveedor: string; total: number; estado: string; concepto: string; foto: boolean; via: string; contab: boolean }
export interface GxRegla { id: number; palabra: string; concepto_id: number; concepto: string }
export interface GxResumen {
  diario_listo: boolean; ia_foto: string | null; ia_texto: string | null; tope: number; usadas_hoy: number;
  mes: { n: number; t: number; ant: number }; por_concepto: { k: string; t: number }[]; ultimos: GxUltimo[];
  conceptos: GxConcepto[]; origenes: GxOrigen[]; cuenta_general: boolean; cuentas: { id: number; lbl: string }[];
  centros: { id: number; nombre: string }[]; puede_crear: boolean; puede_reglas: boolean;
}

export const GX_METODOS: [GxMetodo, string, string][] = [
  ['efectivo', 'Efectivo', 'banknote'], ['tarjeta', 'Tarjeta', 'credit-card'], ['transferencia', 'Transferencia', 'landmark'], ['cheque', 'Cheque', 'file-check'],
];
export const GX_CAPA: Record<GxCapa, string> = { historial: 'Historial', regla: 'Tu regla', diccionario: 'Diccionario', ia: 'IA', ninguna: '' };
