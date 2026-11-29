import { uno } from '@/lib/pg';

/**
 * des-1 · De dónde sale cada archivo del CRM viejo (docs/modulos/desvincular.md §1–§2) y a qué subcarpeta de la carpeta
 * propia de Ecognia va. Los nombres de tabla y columna son fijos (nunca vienen del navegador), así que se pueden poner en
 * el SQL. `ruta` es la expresión que da la ruta guardada por el CRM; `solo` filtra las filas que vienen del CRM.
 */
export interface Fuente {
  clave: string; titulo: string; tabla: string; columna: string; sub: string;
  ruta?: string; solo?: string; claves?: string[];
  /** La ruta se arma con otras columnas (PACS): no se exige que la columna tenga texto. */
  calculada?: boolean;
}

const F = (clave: string, titulo: string, tabla: string, columna: string, sub: string, extra: Partial<Fuente> = {}): Fuente =>
  ({ clave, titulo, tabla, columna, sub, ...extra });

export const FUENTES: Fuente[] = [
  F('usuarios_foto', 'Fotos de usuarios', 'seguridad.usuarios', 'foto', 'usuarios'),
  F('medicos_foto', 'Fotos de médicos', 'clinico.medicos', 'foto', 'medicos'),
  F('medicos_firma', 'Firmas de médicos', 'clinico.medicos', 'firma', 'medicos'),
  F('medicos_sello', 'Sellos de médicos', 'clinico.medicos', 'sello', 'medicos'),
  F('pacientes_foto', 'Fotos de pacientes', 'clinico.pacientes', 'foto', 'pacientes'),
  F('empresas_logo', 'Logos de empresas', 'ocupacional.empresas', 'logo', 'empresas'),
  F('eval_archivos', 'Estudios de evaluaciones', 'clinico.evaluacion_archivos', 'ruta', 'clinico/evaluaciones', { solo: 't.legacy_id IS NOT NULL' }),
  F('eval_firma', 'Firmas de pacientes (evaluaciones)', 'clinico.evaluaciones', 'firma_paciente_img', 'clinico/evaluaciones'),
  F('notas_adjuntos', 'Adjuntos de notas de evolución', 'clinico.notas_evolucion_adjuntos', 'archivo_path', 'clinico/notas', { solo: 't.legacy_id IS NOT NULL' }),
  F('legales_pdf', 'PDF de médico-legales', 'documentos.medico_legales', 'pdf_path', 'clinico/medico-legales'),
  F('legales_firma_pac', 'Firmas de pacientes (médico-legales)', 'documentos.medico_legales', 'firma_paciente', 'clinico/medico-legales'),
  F('legales_firma_med', 'Firmas de médicos (médico-legales)', 'documentos.medico_legales', 'firma_medico', 'clinico/medico-legales'),
  F('legales_firma_tes', 'Firmas de testigos (médico-legales)', 'documentos.medico_legales', 'firma_testigo', 'clinico/medico-legales'),
  F('cert_pdf', 'PDF de certificados', 'documentos.certificados', 'pdf_ruta', 'clinico/certificados'),
  F('cert_apostilla', 'Apostillas de certificados', 'documentos.certificados', 'apostilla_ruta', 'clinico/certificados'),
  F('pacs', 'Imágenes de PACS', 'pacs.archivos', 'ruta_relativa', 'pacs', {
    solo: 't.legacy_id IS NOT NULL', calculada: true,
    // Igual que pacs_archivo_rel() del PHP: ruta_relativa si es válida; si no, pacs/<estudio>/<archivo> (relativa a uploads/)
    ruta: `'uploads/' || CASE WHEN t.ruta_relativa ~ '^pacs/[0-9]+/[A-Za-z0-9._-]+$' THEN t.ruta_relativa ELSE 'pacs/' || t.estudio_id || '/' || t.nombre_archivo END`,
  }),
  F('citas_receta', 'Recetas traídas a la cita', 'agenda.citas', 'imagen_receta', 'agenda'),
  F('gastos', 'Comprobantes de gastos', 'contabilidad.gastos', 'comprobante_path', 'finanzas'),
  F('caja_chica', 'Comprobantes de caja chica', 'contabilidad.caja_chica_movimientos', 'comprobante_path', 'finanzas'),
  F('conciliaciones', 'Estados de cuenta', 'contabilidad.conciliaciones', 'archivo', 'finanzas'),
  F('items_imagen', 'Imágenes de ítems', 'finanzas.items', 'imagen_path', 'items'),
  F('inv_doc_resp', 'Firmas de inventario (documentos, responsable)', 'inventario.documentos', 'firma_responsable', 'inventario'),
  F('inv_doc_rec', 'Firmas de inventario (documentos, receptor)', 'inventario.documentos', 'firma_receptor', 'inventario'),
  F('inv_mov_resp', 'Firmas de inventario (movimientos, responsable)', 'inventario.movimientos', 'firma_responsable', 'inventario'),
  F('inv_mov_rec', 'Firmas de inventario (movimientos, receptor)', 'inventario.movimientos', 'firma_receptor', 'inventario'),
  F('clinica', 'Logos, sello y firma de la clínica', 'sistema.configuracion', 'valor', 'clinica', {
    claves: ['clinic_logo_path', 'clinic_logo_white_path', 'clinic_sello_path', 'clinic_director_firma_path', 'tv_logo_path'],
  }),
];

/** Solo nombres simples (esquema.tabla y columna): nada que venga de fuera llega aquí, pero se comprueba igual. */
const NOMBRE = /^[a-z_]+(\.[a-z_]+)?$/;
export function fuenteSegura(f: Fuente): Fuente {
  if (!NOMBRE.test(f.tabla) || !NOMBRE.test(f.columna)) throw new Error(`Fuente no válida: ${f.clave}`);
  return f;
}

/** Expresión SQL de la ruta guardada por el CRM y el filtro de las filas a revisar. */
export function rutaSql(f: Fuente) { return f.ruta ?? `btrim(t.${f.columna})`; }
export function filtroSql(f: Fuente) {
  // Solo lo que parece un archivo (termina en .png, .pdf…): las firmas guardadas como base64 ya viven en la base.
  const base = f.calculada ? [`coalesce(t.${f.columna}, '') NOT LIKE 'ecognia:%'`]
    : [`t.${f.columna} ~* '\\.(png|jpe?g|webp|gif|pdf)$'`, `t.${f.columna} NOT LIKE 'ecognia:%'`, `t.${f.columna} NOT LIKE 'data:%'`];
  if (f.solo) base.push(f.solo);
  if (f.claves) base.push(`t.clave IN (${f.claves.map((c) => `'${c.replace(/[^a-z_]/g, '')}'`).join(', ')})`);
  return base.join(' AND ');
}

/** ¿Parece una ruta de archivo? (las firmas a veces se guardan como base64 sin «data:»: esas ya viven en la base). */
export const pareceRuta = (r: string) => r.length < 400 && /^[\w./ ()áéíóúñÁÉÍÓÚÑ-]+\.(png|jpe?g|webp|gif|pdf)$/i.test(r) && !r.includes('..');

/** Lugares donde puede estar, relativos a la raíz del CRM (algunas filas guardan «uploads/…», otras sin el prefijo). */
export function candidatas(ruta: string): string[] {
  const r = ruta.replace(/\\/g, '/').replace(/^\/+/, '').replace(/^https?:\/\/[^/]+\//i, '');
  return [...new Set([r, r.startsWith('uploads/') || r.startsWith('images/') ? '' : `uploads/${r}`].filter(Boolean))];
}

/**
 * des-2 · La copia de un archivo del CRM (ruta relativa en la carpeta de Ecognia, sin «ecognia:») o null si todavía no se
 * copió. Para los módulos que sirven sus propios archivos con su permiso (estudios de evaluaciones, imágenes de PACS).
 */
export async function copiaDe(tabla: string, columna: string, filaId: number): Promise<string | null> {
  const r = await uno<{ ruta_nueva: string }>(`SELECT ruta_nueva FROM sistema.archivos_copiados
    WHERE tabla = :t AND columna = :c AND fila_id = :id AND estado = 'copiado' ORDER BY copiado_en DESC LIMIT 1`, { t: tabla, c: columna, id: filaId }).catch(() => null);
  return r?.ruta_nueva?.startsWith('ecognia:') ? r.ruta_nueva.slice('ecognia:'.length) : null;
}
