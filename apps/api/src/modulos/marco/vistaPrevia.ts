import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { env } from '../../lib/env';
import { cfgTexto } from '../acceso/config';
import { logoDeGrupo } from './identidad';

/**
 * Vista previa del enlace en WhatsApp y demás apps (og-1, docs/propuesta-vista-previa-enlace.md). WhatsApp no ejecuta
 * JavaScript: solo lee el <head> del HTML. Aquí se agregan las etiquetas Open Graph a la misma página de la SPA en las
 * rutas públicas. P0: NUNCA datos del paciente (ni nombre, ni número, ni fechas); solo el tipo de documento y la clínica.
 */
export type TipoPagina = 'reservar' | 'mi-cita' | 'validar';

export const DOCUMENTOS: Record<string, string> = {
  indicacion: 'Indicación médica', certificado: 'Certificado médico', evaluacion: 'Evaluación médica',
  pacs: 'Informe de imágenes', 'reporte-salud': 'Reporte de salud', 'medico-legal': 'Documento médico-legal', factura: 'Factura',
};

/** Textos de la tarjeta: [título corto de la imagen, frase de la imagen, descripción del enlace]. */
export function textosPagina(t: TipoPagina, doc = ''): { titulo: string; frase: string; desc: string; nombreDoc: string } {
  if (t === 'reservar') return { titulo: 'Reserve su cita', frase: 'Reserve su cita en línea', desc: 'Elija el servicio, el día y la hora. Confirmación al instante.', nombreDoc: '' };
  if (t === 'mi-cita') return { titulo: 'Tu cita', frase: 'Tu cita', desc: 'Mira, cambia o cancela tu cita.', nombreDoc: '' };
  const nombreDoc = DOCUMENTOS[doc] ?? 'Documento';
  return { titulo: nombreDoc, frase: 'Verifica tu documento', desc: 'Comprueba su autenticidad y descarga el documento.', nombreDoc };
}

/** Lo que la imagen necesita de la clínica; el logo respeta el interruptor «Reserva en línea» (D3). */
export async function clinicaPagina() {
  const [com = '', legal = '', tel = '', dir = ''] = await Promise.all(['clinic_nombre_com', 'clinic_name', 'clinic_phone', 'clinic_address'].map((k) => cfgTexto(k, '')));
  const logo = (await logoDeGrupo('reserva', 'clinic_icono_path')) || (await logoDeGrupo('reserva'));
  const nombre = (com || legal || 'Ecognia').trim();
  const detalle = [dir.split(',').pop()?.trim(), tel && `Tel. ${tel}`].filter(Boolean).join(' · ');
  return { nombre, detalle, logo, version: createHash('sha1').update(`${logo}|${nombre}|${detalle}`).digest('hex').slice(0, 10) };
}

const at = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

let plantilla: string | null = null;
async function indexHtml(): Promise<string> {
  // public/ es la web compilada (tools/empaquetar-smarterasp.sh); se lee una vez por arranque
  plantilla ??= await readFile(path.join(process.cwd(), 'public', 'index.html'), 'utf8');
  return plantilla;
}

/** El index.html de la SPA con el título y las etiquetas Open Graph de esa página pública. */
export async function paginaConVistaPrevia(t: TipoPagina, doc: string, ruta: string): Promise<string> {
  const [html, cl] = await Promise.all([indexHtml(), clinicaPagina()]);
  const x = textosPagina(t, doc), titulo = `${x.titulo} · ${cl.nombre}`;
  const base = env().APP_URL.replace(/\/$/, '');
  const meta: [string, string][] = [['og:type', 'website'], ['og:site_name', cl.nombre], ['og:locale', 'es_DO'], ['og:title', titulo], ['og:description', x.desc]];
  if (base) {
    const q = new URLSearchParams({ t, ...(t === 'validar' ? { d: doc in DOCUMENTOS ? doc : '' } : {}), v: cl.version });
    meta.push(['og:url', `${base}${ruta}`], ['og:image', `${base}/api/publico/og?${q}`], ['og:image:type', 'image/png'],
      ['og:image:width', '1200'], ['og:image:height', '630'], ['og:image:alt', `${x.frase} · ${cl.nombre}`]);
  }
  const etiquetas = [`<meta name="description" content="${at(x.desc)}" />`, ...meta.map(([p, c]) => `<meta property="${p}" content="${at(c)}" />`)].join('\n    ');
  return html.replace(/<title>[^<]*<\/title>/, `<title>${at(titulo)}</title>\n    ${etiquetas}`);
}
