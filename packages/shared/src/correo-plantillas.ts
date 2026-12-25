/**
 * doc-5 (docs/propuesta-doc5.md, G1–G6 aprobados por Carlos el 18-dic-2026): los correos al paciente como plantillas
 * de Documentos › Plantillas › Correos. Cada correo guarda su asunto, su cuerpo, el WhatsApp y el SMS como bloques con
 * Datos (el mismo formato de los documentos, nunca HTML), si lleva el botón y si adjunta el PDF. Se guardan en
 * documentos.plantillas con tipo «correo» y su clave, con borrador, versiones y bitácora.
 */
import { z } from 'zod';
import { bloqueSchema, type Bloque, type EnLinea } from './documento-bloques.js';
import { DATOS_EJEMPLO } from './documento-datos.js';
import type { PermisoPedido } from './permisos.js';
import { CORREOS_AGENDA } from './correo-agenda.js';
import { CORREOS_CLINICOS } from './correo-clinico.js';

export const correoPlantillaSchema = z.object({
  asunto: z.array(bloqueSchema).min(1).max(4),
  cuerpo: z.array(bloqueSchema).min(1).max(80),
  /** Botón grande para abrir el documento (o validarlo). */
  boton: z.boolean(),
  /** Adjuntar el PDF al correo. */
  adjunto: z.boolean(),
  whatsapp: z.array(bloqueSchema).max(20),
  sms: z.array(bloqueSchema).max(10),
}).strict();
export type CorreoPlantilla = z.infer<typeof correoPlantillaSchema>;

export type SeccionCorreo = 'certificados' | 'recetas' | 'facturas' | 'agenda' | 'legales' | 'pacs' | 'evaluaciones' | 'portal';
/** Cada sección sigue el permiso de edición de su módulo (G5). */
export const SECCIONES_CORREO: Record<SeccionCorreo, { etiqueta: string; icono: string; permisos: PermisoPedido[] }> = {
  certificados: { etiqueta: 'Certificados', icono: 'scroll-text', permisos: ['puede_editar_certificados'] },
  recetas: { etiqueta: 'Recetas y órdenes', icono: 'pill', permisos: ['puede_configurar_sistema', 'puede_cfg_indicaciones'] },
  facturas: { etiqueta: 'Facturas', icono: 'receipt-text', permisos: ['puede_configurar_sistema', 'puede_cfg_contabilidad'] },
  agenda: { etiqueta: 'Agenda', icono: 'calendar-days', permisos: ['puede_configurar_sistema', 'puede_cfg_notificaciones'] },
  legales: { etiqueta: 'Médico-legales', icono: 'file-signature', permisos: ['puede_gestionar_plantillas_doc'] },
  // doc-5c (C1): quien configura PACS o Evaluación médica
  pacs: { etiqueta: 'PACS', icono: 'monitor', permisos: ['puede_configurar_sistema', 'puede_cfg_pacs'] },
  evaluaciones: { etiqueta: 'Evaluaciones', icono: 'heart-pulse', permisos: ['puede_configurar_sistema', 'puede_cfg_evaluaciones'] },
  // qr-2a (V5): el ticket de acceso al portal; lo configura quien configura Recetas y Órdenes (Plantillas › Ticket de acceso)
  portal: { etiqueta: 'Portal del paciente', icono: 'qr-code', permisos: ['puede_configurar_sistema', 'puede_cfg_indicaciones'] },
};

export const CLAVES_CORREO = ['certificado', 'apostilla', 'indicacion', 'factura', 'cotizacion',
  'confirmacion', 'recordatorio', 'cambio_cita', 'cancelacion', 'agradecimiento', 'no_show', 'medicolegal',
  'pacs_informe', 'pacs_informes', 'evaluacion', 'portal_acceso'] as const;
export type ClaveCorreo = (typeof CLAVES_CORREO)[number];

export interface DefCorreo {
  clave: ClaveCorreo;
  seccion: SeccionCorreo;
  etiqueta: string;
  /** Cuándo sale, en una línea. */
  cuando: string;
  /** Texto del botón y el Dato con su enlace; sin botón, el correo no lo ofrece. */
  boton?: { texto: string; enlace: 'envio.enlace' | 'envio.validar' };
  /** false: el botón existe pero la primera versión lo trae apagado (como sale hoy). */
  botonInicial?: false;
  /** El PDF: «siempre» va adjunto, «nunca» no hay PDF; sin valor, se elige en la ficha. */
  adjunto?: 'siempre' | 'nunca';
  /** false: el correo no tiene WhatsApp (p. ej. Médico-legales). */
  whatsapp?: false;
  /** Los Datos que ofrece este correo. */
  datos: string[];
  /** Variables del texto de hoy ({paciente}…) → Dato. Con ellas se copia el texto de hoy a la primera versión (G2). */
  variables: Record<string, string>;
  sms: boolean;
  /** Datos ficticios propios de este correo para la vista previa y la prueba (el resto, de DATOS_EJEMPLO). */
  ejemplo: Record<string, string>;
}

const CLINICA = ['clinica.nombre', 'clinica.telefono', 'clinica.direccion'];
const VAR_CERT = { '{nombre}': 'paciente.primer_nombre', '{paciente}': 'paciente.nombre', '{numero}': 'documento.numero', '{tipo}': 'documento.tipo', '{fecha}': 'documento.fecha',
  '{destino}': 'envio.destino', '{centro}': 'clinica.nombre', '{enlace}': 'envio.validar' };
const VAR_VENTA = { '{cliente}': 'envio.cliente', '{documento}': 'documento.tipo', '{numero}': 'documento.numero', '{total}': 'envio.total',
  '{vence}': 'envio.vence_frase', '{enlace}': 'envio.enlace', '{centro}': 'clinica.nombre', '{telefono_centro}': 'clinica.telefono' };
const EJ_CERT = { 'documento.tipo': 'Certificado de reposo', 'documento.numero': 'CERT-000123' };
const DATOS_CERT = ['paciente.nombre', 'paciente.primer_nombre', 'documento.numero', 'documento.tipo', 'documento.fecha', 'envio.validar', ...CLINICA];
const DATOS_VENTA = ['envio.cliente', 'documento.tipo', 'documento.numero', 'documento.fecha', 'envio.total', 'envio.vence', 'envio.vence_frase', 'envio.enlace', ...CLINICA];

export const CORREOS: DefCorreo[] = [
  { clave: 'certificado', seccion: 'certificados', etiqueta: 'Certificado médico', cuando: 'Al enviar un certificado al paciente.',
    boton: { texto: 'Validar certificado', enlace: 'envio.validar' }, datos: DATOS_CERT, variables: VAR_CERT, sms: false, ejemplo: EJ_CERT },
  { clave: 'apostilla', seccion: 'certificados', etiqueta: 'Certificado apostillado', cuando: 'Al enviar el certificado ya apostillado por el MIREX.',
    boton: { texto: 'Validar certificado', enlace: 'envio.validar' }, datos: [...DATOS_CERT, 'envio.destino'], variables: VAR_CERT, sms: false, ejemplo: EJ_CERT },
  { clave: 'indicacion', seccion: 'recetas', etiqueta: 'Receta u orden', cuando: 'Al enviar una receta, orden o referimiento al paciente.',
    boton: { texto: 'Ver mi documento', enlace: 'envio.enlace' },
    datos: ['paciente.primer_nombre', 'paciente.nombre', 'documento.tipo', 'documento.numero', 'documento.fecha', 'envio.vence', 'medico.nombre', 'envio.enlace', 'envio.validar', ...CLINICA],
    variables: { '{nombre}': 'paciente.primer_nombre', '{paciente}': 'paciente.nombre', '{titulo}': 'documento.tipo', '{numero}': 'documento.numero',
      '{fecha}': 'documento.fecha', '{vence}': 'envio.vence', '{medico}': 'medico.nombre', '{centro}': 'clinica.nombre', '{telefono_centro}': 'clinica.telefono',
      '{enlace}': 'envio.enlace', '{validar}': 'envio.validar' }, sms: true,
    ejemplo: { 'documento.tipo': 'Receta médica', 'documento.numero': 'RX-000321' } },
  { clave: 'factura', seccion: 'facturas', etiqueta: 'Factura', cuando: 'Al enviar una factura al cliente.',
    boton: { texto: 'Ver mi factura', enlace: 'envio.enlace' }, datos: DATOS_VENTA, variables: VAR_VENTA, sms: false,
    ejemplo: { 'documento.tipo': 'factura', 'documento.numero': 'FAC-000123 (NCF B0100000123)' } },
  { clave: 'cotizacion', seccion: 'facturas', etiqueta: 'Cotización', cuando: 'Al enviar una cotización al cliente.',
    boton: { texto: 'Ver mi cotización', enlace: 'envio.enlace' }, datos: DATOS_VENTA, variables: VAR_VENTA, sms: false,
    ejemplo: { 'documento.tipo': 'cotización', 'documento.numero': 'COT-000045', 'envio.vence_frase': 'Válida hasta el 17/01/2027.' } },
  ...CORREOS_AGENDA,
  ...CORREOS_CLINICOS,
];
/** Datos ficticios de un correo (vista previa y «Enviarme una prueba»): nunca los de un paciente real. */
export const datosEjemploCorreo = (def: DefCorreo): Record<string, string> => ({ ...DATOS_EJEMPLO, ...def.ejemplo });
/** Lo mismo con el nombre, teléfono y dirección reales de la clínica (son de la empresa, no del paciente). */
export const datosVistaCorreo = (def: DefCorreo, m: MarcaCorreo): Record<string, string> => ({
  ...datosEjemploCorreo(def), 'clinica.nombre': m.clinica, ...(m.telefono ? { 'clinica.telefono': m.telefono } : {}), ...(m.direccion ? { 'clinica.direccion': m.direccion } : {}) });
export const defCorreo = (clave: string) => CORREOS.find((c) => c.clave === clave);
export const esClaveCorreo = (v: unknown): v is ClaveCorreo => typeof v === 'string' && (CLAVES_CORREO as readonly string[]).includes(v);

/* ── Texto de hoy ({var}) → bloques con Datos ───────────────────────────────────────────────────── */
const VAR = /\{[a-z_]+\}/g;
function enLinea(linea: string, mapa: Record<string, string>): EnLinea[] {
  const r: EnLinea[] = [];
  const texto = (v: string) => { if (v) { const u = r[r.length - 1]; if (u?.t === 'texto' && !u.m) u.v += v; else r.push({ t: 'texto', v }); } };
  let pos = 0;
  for (const k of linea.matchAll(VAR)) {
    texto(linea.slice(pos, k.index));
    pos = k.index! + k[0].length;
    if (mapa[k[0]]) r.push({ t: 'dato', campo: mapa[k[0]]! });
    else texto(k[0]);
  }
  texto(linea.slice(pos));
  return r;
}
/** Texto con variables → párrafos (una línea en blanco separa párrafos; un salto simple queda como salto de línea). */
export function textoVarsABloques(texto: string, mapa: Record<string, string>): Bloque[] {
  const ps = texto.replace(/\r\n?/g, '\n').trim().split(/\n[ \t]*\n/).filter((p) => p.trim());
  const bloques: Bloque[] = ps.map((p) => ({ tipo: 'parrafo', contenido: p.trim().split('\n').flatMap((l, i) => [...(i ? [{ t: 'linea' } as EnLinea] : []), ...enLinea(l, mapa)]) }));
  return bloques.length ? bloques : [{ tipo: 'parrafo', contenido: [] }];
}

export interface TextosHoy { asunto: string; cuerpo: string; whatsapp: string; sms?: string; adjunto: boolean }
/** El correo de hoy convertido a plantilla: así la primera versión dice lo mismo que sale ahora (G2). */
export function correoDeHoy(def: DefCorreo, t: TextosHoy): CorreoPlantilla {
  return {
    asunto: textoVarsABloques(t.asunto.replace(/\s*\n\s*/g, ' '), def.variables).slice(0, 1),
    cuerpo: textoVarsABloques(t.cuerpo, def.variables),
    boton: !!def.boton && def.botonInicial !== false,
    adjunto: def.adjunto ? def.adjunto === 'siempre' : t.adjunto,
    whatsapp: def.whatsapp === false ? [] : textoVarsABloques(t.whatsapp, def.variables),
    sms: def.sms ? textoVarsABloques(t.sms ?? '', def.variables) : [],
  };
}

/** Los valores de las variables de hoy ({paciente}: 'Ana…') → los Datos del correo. Así cada módulo reusa lo que ya arma. */
export function datosDeVariables(def: DefCorreo, vars: Record<string, string | null | undefined>): Record<string, string> {
  const d: Record<string, string> = {};
  for (const [v, campo] of Object.entries(def.variables)) {
    const x = vars[v] ?? vars[v.slice(1, -1)];
    if (x != null && !(campo in d)) d[campo] = String(x);
  }
  return d;
}

/** Lo que devuelve la API por correo: la versión en uso, el borrador y el texto de hoy para «Restaurar». */
export interface CorreoFicha {
  clave: ClaveCorreo;
  publicada: { id: number; version: number; contenido: CorreoPlantilla; actualizado_en: string } | null;
  borrador: { id: number; version: number; contenido: CorreoPlantilla; actualizado_en: string } | null;
  hoy: CorreoPlantilla;
}
export interface MarcaCorreo { clinica: string; logo: string | null; telefono: string; direccion: string }
