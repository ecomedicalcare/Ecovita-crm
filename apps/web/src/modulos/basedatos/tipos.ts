/** Respuestas de /api/basedatos (mismas formas que apps/api/src/modulos/basedatos/estado.ts). */
export interface Conexion { ok: boolean; version?: string; base?: string; usuario?: string; zona?: string; error?: string }
export interface MigracionEsquema { version: string; nombre: string; aplicada: string | null; cambiada: boolean }
export interface Servidor { node: string; programa: string; carpeta: string }
export interface EstadoBase { servidor: Servidor; configurado: boolean; conexion: Conexion; esquema: MigracionEsquema[] }
