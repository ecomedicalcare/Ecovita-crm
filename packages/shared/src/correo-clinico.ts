/**
 * doc-5c (C1–C6 aprobados por Carlos el 18-dic-2026): el informe de PACS (con un estudio y con varios en el mismo envío)
 * y la evaluación médica al paciente, como plantillas de Plantillas › Correos. El modal de envío abre con este texto ya
 * lleno y se puede cambiar en cada envío (C2). En PACS los enlaces de verificación van siempre, fijos debajo del mensaje
 * (C4); el enlace del WhatsApp se agrega solo al final (C5).
 */
import type { DefCorreo } from './correo-plantillas.js';
import { PACS_ASUNTO0, PACS_CUERPO0 } from './configuracion-secciones.js';

const CLINICA = ['clinica.nombre', 'clinica.telefono', 'clinica.direccion'];
/** Variables de la plantilla de hoy de Configuración › PACS (`pacs_informe_email_*`); {nombre} son los nombres del paciente. */
const VAR_PACS = { '{nombre}': 'paciente.primer_nombre', '{apellido}': 'paciente.apellido', '{numero_estudio}': 'estudio.numero',
  '{tipo_estudio}': 'estudio.tipo', '{modalidad}': 'estudio.modalidad', '{lista}': 'estudio.lista', '{centro}': 'clinica.nombre' };
const DATOS_PACS = ['paciente.primer_nombre', 'paciente.apellido', 'paciente.nombre', 'estudio.numero', 'estudio.tipo', 'estudio.modalidad', ...CLINICA];
const pacs = (clave: 'pacs_informe' | 'pacs_informes', etiqueta: string, cuando: string, datos: string[] = []): DefCorreo => ({
  clave, seccion: 'pacs', etiqueta, cuando, datos: [...DATOS_PACS, ...datos], variables: VAR_PACS, adjunto: 'siempre', sms: false, ejemplo: {} });

export const CORREOS_CLINICOS: DefCorreo[] = [
  pacs('pacs_informe', 'Informe listo', 'Al enviar al paciente el informe firmado de un estudio. Debajo del mensaje van siempre los enlaces para verificarlo y descargar las imágenes.'),
  pacs('pacs_informes', 'Varios informes', 'Al enviar en un mismo correo los informes de varios estudios del paciente.', ['estudio.lista']),
  { clave: 'evaluacion', seccion: 'evaluaciones', etiqueta: 'Evaluación médica', cuando: 'Al enviar al paciente su evaluación médica o su certificado de aptitud.',
    boton: { texto: 'Verificar mi evaluación', enlace: 'envio.validar' }, botonInicial: false, adjunto: 'siempre', sms: false,
    datos: ['paciente.nombre', 'paciente.primer_nombre', 'documento.numero', 'envio.validar', ...CLINICA],
    variables: { '{nombre}': 'paciente.primer_nombre', '{paciente}': 'paciente.nombre', '{codigo}': 'documento.numero', '{clinica}': 'clinica.nombre',
      '{telefono}': 'clinica.telefono', '{enlace}': 'envio.validar' },
    ejemplo: { 'documento.numero': 'EVA-2026-000077' } },
];

/** Textos de siempre (los que salen hoy cuando no se escribe nada), con las variables de hoy. */
export const TEXTO_CLINICO: Record<'pacs_informe' | 'pacs_informes' | 'evaluacion', { asunto: string; cuerpo: string; whatsapp: string }> = {
  pacs_informe: { asunto: PACS_ASUNTO0, cuerpo: PACS_CUERPO0,
    whatsapp: 'Hola {nombre}, su informe radiológico ya está listo ({centro}). Puede verlo y descargar sus imágenes aquí:' },
  pacs_informes: { asunto: 'Informes radiológicos — {nombre} — {centro}',
    cuerpo: 'Estimado/a {nombre},\n\nAdjuntos encontrará sus informes radiológicos:\n{lista}\n\nSi tiene alguna pregunta, no dude en contactarnos.\n\nAtentamente,\n{centro}',
    whatsapp: 'Hola {nombre}, sus informes radiológicos ya están listos ({centro}). Puede verlos y descargar sus imágenes aquí:' },
  evaluacion: { asunto: 'Su evaluación médica {codigo} — {clinica}',
    cuerpo: 'Estimado/a {paciente}:\n\nLe enviamos adjunta su evaluación médica {codigo}.\n\nEste documento contiene información médica confidencial.\n\nAtentamente,\n{clinica}\n{telefono}',
    whatsapp: 'Hola {nombre}, su evaluación médica {codigo} ya está completada. Puede verificarla aquí:' },
};

const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
/** C4: los enlaces de verificación de PACS, fijos debajo del mensaje (el envío y la vista previa usan el mismo). */
export function anexoPacs(estudios: { numero: string; tipo: string; url: string }[]): { html: string; texto: string } {
  const titulo = 'Verifique su informe y descargue sus imágenes aquí:';
  return {
    html: `<p style="margin:16px 0 8px">${titulo}</p><ul style="margin:0 0 14px;padding-left:22px;line-height:1.6">${
      estudios.map((e) => `<li><a href="${esc(e.url)}">${esc(e.numero)} · ${esc(e.tipo)}</a></li>`).join('')}</ul>`,
    texto: `${titulo}\n${estudios.map((e) => `${e.numero} (${e.tipo}): ${e.url}`).join('\n')}`,
  };
}
/** Ejemplo ficticio de los enlaces para la vista previa de Plantillas › Correos. */
export const anexoEjemplo = (clave: string) => (clave === 'pacs_informe' || clave === 'pacs_informes'
  ? anexoPacs([{ numero: 'PACS-2026-000124', tipo: 'Sonografía abdominal', url: 'https://ejemplo.ecognia.app/validar/pacs?token=AB12CD' },
    ...(clave === 'pacs_informes' ? [{ numero: 'PACS-2026-000125', tipo: 'Radiografía de tórax', url: 'https://ejemplo.ecognia.app/validar/pacs?token=EF34GH' }] : [])])
  : undefined);
