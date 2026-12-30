import type { CanalAviso } from '@ecovita/shared';
import { env } from '@/lib/env';
import { correo, whatsapp } from '../agenda/avisos/canales';
import { nombreClinica } from '../agenda/avisos/plantillas';
import { enviarPush } from './push';

/**
 * Entrega de un aviso (uno solo o un grupo: el resumen de la hora o los iguales juntados) por el canal elegido.
 * Correo: la lista completa con su enlace. Notificación en el celular: el título y, si son varios, los primeros títulos;
 * al tocarla abre Ecognia (pide sesión). WhatsApp: el título y la lista corta, sin enlaces (se abre Ecognia aparte).
 */
export type Item = { titulo: string; cuerpo: string; url: string | null };
export interface Persona { id: number; email: string | null; telefono?: string | null; nombre: string }

const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
const enlace = (url: string | null) => (url && env().APP_URL ? `${env().APP_URL}${url}` : '');

export async function enviarCorreo(para: string, nombre: string, asunto: string, items: Item[]) {
  const clinica = await nombreClinica();
  const filas = items.map((x) => { const u = enlace(x.url); return `<li style="margin:0 0 8px;"><b>${esc(x.titulo)}</b><br>${esc(x.cuerpo)}${u ? ` · <a href="${esc(u)}">Ver en Ecognia</a>` : ''}</li>`; }).join('');
  const html = `<div style="font-family:Arial,sans-serif;"><p>${esc(clinica)} · avisos de Ecognia</p><ul style="padding-left:18px;">${filas}</ul><p style="color:#64748b;font-size:12px;">Los recibes porque te suscribiste en Perfil › Avisos.</p></div>`;
  const texto = items.map((x) => `• ${x.titulo}: ${x.cuerpo}`).join('\n');
  return correo(para, nombre, asunto, html, texto);
}

export async function entregar(canal: CanalAviso, p: Persona, asunto: string, items: Item[]): Promise<{ ok: boolean; error?: string }> {
  if (canal === 'correo') return p.email ? enviarCorreo(p.email, p.nombre, asunto, items) : { ok: false, error: 'Sin correo en su perfil' };
  if (canal === 'push') {
    const uno = items.length === 1 ? items[0]! : null;
    return enviarPush(p.id, { titulo: asunto, cuerpo: uno ? uno.cuerpo : `${items.slice(0, 4).map((x) => x.titulo).join(' · ')}${items.length > 4 ? ' …' : ''}`,
      url: uno?.url ?? '/en-vivo', etiqueta: uno ? '' : 'resumen' });
  }
  if (!p.telefono) return { ok: false, error: 'Sin teléfono en su perfil' };
  // Texto propio (como el resumen diario al administrador) por el proveedor de WhatsApp de Configuración › Notificaciones
  const texto = [`*${asunto}*`, ...items.slice(0, 10).map((x) => `• ${x.titulo}${items.length === 1 ? `\n${x.cuerpo}` : ''}`), items.length > 10 ? `… y ${items.length - 10} más` : '']
    .filter(Boolean).join('\n');
  return whatsapp(null, p.telefono, {}, 'aviso_equipo', texto);
}
