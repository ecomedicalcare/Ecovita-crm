import { correoPlantillaSchema, datosDeVariables, defCorreo, dibujarCorreo, type ClaveCorreo, type CorreoDibujado } from '@ecovita/shared';
import { uno } from '@/lib/pg';
import { marcaCorreo } from './marca';

/**
 * doc-5a: lo que usan los módulos al enviar. Con un correo publicado en Plantillas › Correos devuelve el correo ya
 * dibujado (asunto, HTML, texto, WhatsApp, SMS) y si lleva el PDF; sin publicado devuelve null y el módulo manda el
 * texto de hoy, así nada cambia hasta que la clínica publique (regla de despliegue de doc-5).
 */
export type CorreoListo = CorreoDibujado & { adjunto: boolean };
/** `vars`: las variables que el módulo ya arma para el texto de hoy ({paciente}, {numero}…), con o sin llaves. */
export async function correoPublicado(clave: ClaveCorreo, vars: Record<string, string | null | undefined>, acento?: string): Promise<CorreoListo | null> {
  const f = await uno<{ contenido: unknown }>(`SELECT contenido FROM documentos.plantillas WHERE tipo = 'correo' AND clave = :clave AND idioma = 'es'
    AND estado = 'publicada' AND coalesce(empresa_id, 0) = 0 AND deleted_at IS NULL`, { clave });
  const c = f ? correoPlantillaSchema.safeParse(f.contenido) : null;
  if (!c?.success) return null;
  const def = defCorreo(clave)!, marca = await marcaCorreo();
  const datos = { ...datosDeVariables(def, vars), 'clinica.nombre': vars['{centro}'] ?? vars.centro ?? marca.clinica, 'clinica.telefono': marca.telefono, 'clinica.direccion': marca.direccion };
  return { ...dibujarCorreo(def, c.data, datos, { marca, acento }), adjunto: c.data.adjunto };
}
