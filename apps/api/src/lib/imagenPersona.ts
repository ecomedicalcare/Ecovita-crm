import { ej } from './pg';
import { guardarArchivo } from './archivos';
import { HttpError } from './http';
import { PREFIJO } from './imagenes';

/**
 * Foto, firma y sello de personas (lim-5, Carlos 10-dic-2026): usuarios, médicos y pacientes. La imagen llega ya
 * recortada y achicada desde el navegador (`components/ecognia/SubirImagen`) en base64; aquí se revisa que sea de verdad
 * PNG, JPG o WEBP de menos de 1 MB y se guarda en la carpeta privada de Ecognia («ecognia:<sub>/AAAA-MM/uuid.ext»).
 * Se sirve solo por /api/archivo con sesión y su permiso (lib/imagenes.ts): nunca por una URL pública.
 */
export const MAX_IMAGEN_PERSONA = 1_048_576;

/** Columnas que se pueden cambiar, con su tabla y su carpeta. */
export const COLUMNAS_IMAGEN = {
  usuario_foto: { tabla: 'seguridad.usuarios', col: 'foto', sub: 'usuarios/fotos' },
  medico_foto: { tabla: 'clinico.medicos', col: 'foto', sub: 'medicos/fotos' },
  medico_firma: { tabla: 'clinico.medicos', col: 'firma', sub: 'medicos/firmas' },
  medico_sello: { tabla: 'clinico.medicos', col: 'sello', sub: 'medicos/sellos' },
  paciente_foto: { tabla: 'clinico.pacientes', col: 'foto', sub: 'pacientes/fotos' },
} as const;
export type ColumnaImagen = keyof typeof COLUMNAS_IMAGEN;

/** Guarda la imagen (o la quita con `b64` vacío) y devuelve la ruta nueva (o null). */
export async function ponerImagen(que: ColumnaImagen, id: number, b64: unknown): Promise<string | null> {
  const c = COLUMNAS_IMAGEN[que];
  const s = String(b64 ?? '');
  let ruta: string | null = null;
  if (s) {
    if (!/^[A-Za-z0-9+/=]+$/.test(s) || s.length > Math.ceil((MAX_IMAGEN_PERSONA * 4) / 3) + 4)
      throw new HttpError(422, 'Imagen no válida: elige un PNG, JPG o WEBP de menos de 1 MB.', 'imagen');
    ruta = PREFIJO + (await guardarArchivo(c.sub, Buffer.from(s, 'base64'), { maxBytes: MAX_IMAGEN_PERSONA, aceptar: ['png', 'jpg', 'webp'] })).ruta;
  }
  const n = await ej(`UPDATE ${c.tabla} SET ${c.col} = :r WHERE id = :id AND deleted_at IS NULL`, { r: ruta, id });
  if (!n) throw new HttpError(404, 'No se encontró el registro.', 'no_encontrado');
  return ruta;
}
