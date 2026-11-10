/**
 * Archivos del CRM PHP (logos de la clínica, fotos de pacientes, médicos y perfiles…).
 * Mientras Ecovita y el CRM convivan, esos archivos siguen en la carpeta del CRM y se muestran desde su
 * dirección pública: no se copia nada y siempre están al día. Al terminar la migración se cambia aquí.
 * Se puede cambiar al compilar con VITE_CRM_PUBLICO_URL.
 */
export const CRM_PUBLICO_URL = ((import.meta.env.VITE_CRM_PUBLICO_URL as string | undefined) || 'https://ecomedicc.do').replace(/\/$/, '');

/** Ruta guardada en la base del CRM (p. ej. 'uploads/pacientes/x.jpg' o 'images/logo.png') → URL pública. */
export function urlCrm(ruta: string | null | undefined): string | null {
  if (!ruta) return null;
  if (/^(https?:|data:)/i.test(ruta)) return ruta;
  return `${CRM_PUBLICO_URL}/${ruta.replace(/\\/g, '/').replace(/^\/+/, '')}`;
}
