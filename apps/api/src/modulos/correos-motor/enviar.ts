import { correoPlantillaSchema, datosDeVariables, defCorreo, dibujarCorreo, type ClaveCorreo, type CorreoDibujado, type CorreoPlantilla, type OpcionesCorreo } from '@ecovita/shared';
import { uno } from '@/lib/pg';
import { correoHoy } from './hoy';
import { marcaCorreo } from './marca';

/**
 * doc-5a: lo que usan los módulos al enviar. Con un correo publicado en Plantillas › Correos devuelve el correo ya
 * dibujado (asunto, HTML, texto, WhatsApp, SMS) y si lleva el PDF; sin publicado devuelve null y el módulo manda el
 * texto de hoy, así nada cambia hasta que la clínica publique (regla de despliegue de doc-5).
 */
export type CorreoListo = CorreoDibujado & { adjunto: boolean };
type Vars = Record<string, string | null | undefined>;

/**
 * Los Datos del correo a partir de las variables que el módulo ya arma para el texto de hoy ({paciente}, {numero}…, con
 * o sin llaves). También acepta Datos directos ('paciente.nombre': …), que no tienen variable en el texto de hoy.
 */
export async function datosCorreo(clave: ClaveCorreo, vars: Vars) {
  const def = defCorreo(clave)!, marca = await marcaCorreo();
  const centro = vars['{centro}'] ?? vars.centro ?? vars['{clinica}'] ?? vars.clinica;
  const directos = Object.fromEntries(Object.entries(vars).filter(([k]) => k.includes('.')));
  const datos = { ...directos, ...datosDeVariables(def, vars), 'clinica.nombre': centro || marca.clinica, 'clinica.telefono': marca.telefono, 'clinica.direccion': marca.direccion };
  return { def, marca, datos };
}

export async function dibujar(clave: ClaveCorreo, c: CorreoPlantilla, vars: Vars, acento?: string, anexo?: OpcionesCorreo['anexo']): Promise<CorreoListo> {
  const { def, marca, datos } = await datosCorreo(clave, vars);
  return { ...dibujarCorreo(def, c, datos, { marca, acento, anexo }), adjunto: c.adjunto };
}

export async function plantillaPublicada(clave: ClaveCorreo): Promise<CorreoPlantilla | null> {
  const f = await uno<{ contenido: unknown }>(`SELECT contenido FROM documentos.plantillas WHERE tipo = 'correo' AND clave = :clave AND idioma = 'es'
    AND estado = 'publicada' AND coalesce(empresa_id, 0) = 0 AND deleted_at IS NULL`, { clave });
  const c = f ? correoPlantillaSchema.safeParse(f.contenido) : null;
  return c?.success ? c.data : null;
}
export async function correoPublicado(clave: ClaveCorreo, vars: Vars, acento?: string, anexo?: OpcionesCorreo['anexo']): Promise<CorreoListo | null> {
  const c = await plantillaPublicada(clave);
  return c ? dibujar(clave, c, vars, acento, anexo) : null;
}

/** doc-5b: lo publicado o, sin publicar, el texto de hoy con el mismo diseño (para avisos nuevos como el cambio de cita). */
export async function correoListo(clave: ClaveCorreo, vars: Vars, acento?: string): Promise<CorreoListo> {
  return (await correoPublicado(clave, vars, acento)) ?? dibujar(clave, await correoHoy(clave), vars, acento);
}
