/** Respuestas de /api/migracion (mismas formas que apps/api/src/modulos/migracion). */
export interface ResultadoMapa {
  clave: string; titulo: string; origen: string; destino: string; leidos: number; escritos: number; enDestino: number;
  huerfanos: { columna: string; n: number; ejemplos: string[] }[]; error?: string; ms: number;
}
export interface EstadoMigracion {
  configurado: boolean;
  conexion: { ok: boolean; version?: string; base?: string; usuario?: string; zona?: string; error?: string };
  esquema: { version: string; nombre: string; aplicada: string | null; cambiada: boolean }[];
  areas: { clave: string; titulo: string; tablas: { clave: string; titulo: string; origen: string; destino: string; enMysql: number | null }[];
    ultima: { inicio: string; fin: string | null; ok: boolean | null; informe: ResultadoMapa[] } | null }[];
}
