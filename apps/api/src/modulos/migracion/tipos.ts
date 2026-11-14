import type { PoolClient } from 'pg';

/** Cómo se copia una tabla del CRM (MySQL) a PostgreSQL. */
export type TipoCol = 'texto' | 'int' | 'num' | 'bool' | 'fecha' | 'fechahora' | 'hora' | 'json' | 'lista';
export interface Col {
  /** Columna de MySQL (si falta en esa instalación, queda null o `def`). */
  de?: string;
  tipo?: TipoCol;
  /** Llave foránea: tabla destino (esquema.tabla) cuyo legacy_id es el valor de MySQL; se guarda su id nuevo. */
  ref?: string;
  /** Con `ref` a una tabla que reúne dos orígenes: solo las filas de este (legacy_tabla). */
  refTabla?: string;
  /** Con `ref`: expresión con la que se busca la fila apuntada (por defecto legacy_id). */
  refClave?: string;
  def?: unknown;
  /** Con `ref`: si el registro al que apunta no existe, la fila no se copia (columna obligatoria). */
  requerido?: boolean;
  /** Valor calculado a partir de la fila completa de MySQL. */
  fn?: (f: Fila) => unknown;
}
export type Fila = Record<string, unknown>;
export interface Mapa {
  clave: string;
  titulo: string;
  origen: string;
  destino: string;
  /** Columna de MySQL con el id original (por defecto 'id'; en papeleras, p. ej. 'paciente_id_original'). */
  legacy?: string;
  /** Para tablas que reúnen varias de MySQL: nombre de la tabla de origen (columna legacy_tabla). */
  legacyTabla?: string;
  /** La tabla destino no tiene columna id (llave propia). */
  sinId?: boolean;
  /** Tabla sin id en el CRM: columnas de su llave natural (ON CONFLICT); no lleva legacy_id. */
  conflicto?: string;
  /** Columna(s) de orden/paginación en MySQL, separadas por coma (por defecto 'id'). */
  orden?: string;
  columnas: Record<string, Col | string>;
  /** Guarda los id originales de las llaves en legacy_refs (jsonb) para poder corregir una traducción después. */
  refsCrudas?: boolean;
  /** Copia especial (normalizaciones): reemplaza el copiado genérico. */
  especial?: (c: PoolClient, filas: Fila[], refs: Refs) => Promise<number>;
}
export type Refs = (tabla: string, clave?: string, legacyTabla?: string) => Promise<Map<string, number>>;
export interface ResultadoMapa {
  clave: string;
  titulo: string;
  origen: string;
  destino: string;
  leidos: number;
  escritos: number;
  enDestino: number;
  huerfanos: { columna: string; n: number; ejemplos: string[] }[];
  error?: string;
  ms: number;
}
