import { asuntoTexto, correoTexto, dibujarCorreo, textoVarsABloques, type ClaveCorreo, type OpcionesCorreo } from '@ecovita/shared';
import { datosCorreo, plantillaPublicada, type CorreoListo } from './enviar';

/**
 * doc-5c (C2, aprobado por Carlos el 18-dic-2026): correos que se pueden cambiar en el modal de envío (PACS y
 * Evaluaciones). El modal abre con el texto de la plantilla publicada ya lleno; si no se toca, sale el correo con su
 * diseño y su formato; si se cambia, sale lo escrito con el mismo diseño. Sin plantilla publicada todo devuelve null y
 * el módulo sigue con el texto de hoy.
 */
type Vars = Record<string, string | null | undefined>;
export interface TextoModal { asunto: string; cuerpo: string; whatsapp: string }

const igual = (a: string, b: string) => a.replace(/\r\n?/g, '\n').trim() === b.replace(/\r\n?/g, '\n').trim();

/** El asunto y el mensaje en texto, para llenar el modal, y el WhatsApp. */
export async function textoModal(clave: ClaveCorreo, vars: Vars): Promise<TextoModal | null> {
  const c = await plantillaPublicada(clave);
  if (!c) return null;
  const { datos } = await datosCorreo(clave, vars);
  return { asunto: asuntoTexto(c.asunto, datos), cuerpo: correoTexto(c.cuerpo, datos), whatsapp: correoTexto(c.whatsapp, datos) };
}

/** El correo a enviar con lo que quedó escrito en el modal. */
export async function correoModal(clave: ClaveCorreo, vars: Vars, escrito: { asunto: string; cuerpo: string }, anexo?: OpcionesCorreo['anexo']): Promise<CorreoListo | null> {
  const c = await plantillaPublicada(clave);
  if (!c) return null;
  const { def, marca, datos } = await datosCorreo(clave, vars);
  const asunto = escrito.asunto.trim(), cuerpo = escrito.cuerpo.trim();
  const propio = {
    ...c,
    asunto: asunto && !igual(asunto, asuntoTexto(c.asunto, datos)) ? textoVarsABloques(asunto, {}).slice(0, 1) : c.asunto,
    cuerpo: cuerpo && !igual(cuerpo, correoTexto(c.cuerpo, datos)) ? textoVarsABloques(cuerpo, {}) : c.cuerpo,
  };
  return { ...dibujarCorreo(def, propio, datos, { marca, anexo }), adjunto: c.adjunto };
}
