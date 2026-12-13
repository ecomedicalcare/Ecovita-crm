import { GRUPOS_LOGO, IDENTIDAD_DEF, OPCIONES_CLINICA, type GrupoLogo, type IdentidadDocs } from '@ecovita/shared';
import { env } from '@/lib/env';
import { cfgBool, cfgNum, cfgTexto } from '../acceso/config';

/**
 * Identidad en los documentos (logo-3, propuesta-logo-clinica §2.2.5): en qué grupos sale el logo, su medida y su
 * posición. Viaja con el marco (datosClinica) para que cada impreso de la web lo aplique igual; aquí también decide la
 * cabecera de los correos y la tarjeta de la reserva en línea.
 */
export async function identidadDocs(): Promise<IdentidadDocs> {
  const al = await cfgTexto('clinic_logo_alinear', 'izquierda');
  const lista = Object.entries(GRUPOS_LOGO) as [GrupoLogo, (typeof GRUPOS_LOGO)[GrupoLogo]][];
  const grupos = Object.fromEntries(await Promise.all(lista.map(async ([g, [clave]]) => [g, await cfgBool(clave, true)]))) as Record<GrupoLogo, boolean>;
  return {
    ancho: Math.round(await cfgNum('clinic_logo_width_mm', IDENTIDAD_DEF.ancho, 8, 60)),
    alto: Math.round(await cfgNum('clinic_logo_height_mm', IDENTIDAD_DEF.alto, 0, 40)),
    alinear: (OPCIONES_CLINICA.clinic_logo_alinear as readonly string[]).includes(al) ? (al as IdentidadDocs['alinear']) : 'izquierda',
    bn: await cfgBool('logo_ticket_bn', true),
    grupos,
  };
}

/** Logo para un grupo: la ruta guardada (solo las de Ecognia) o '' si el grupo está apagado o no hay logo. */
export async function logoDeGrupo(grupo: GrupoLogo, clave: 'clinic_logo_path' | 'clinic_logo_white_path' | 'clinic_icono_path' = 'clinic_logo_path'): Promise<string> {
  if (!(await cfgBool(GRUPOS_LOGO[grupo][0], true))) return '';
  const r = (await cfgTexto(clave, '')).trim();
  return r.startsWith('ecognia:') ? r : '';
}

const h = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/**
 * Cabecera de los correos a pacientes: el ícono cuadrado (o el principal) y el nombre de la clínica. Va por la URL
 * pública de /api/publico/logo, porque Gmail y Outlook no muestran imágenes incrustadas como data URI. Sin dirección
 * pública (APP_URL) o con el grupo apagado, el correo sale sin logo.
 */
export async function cabeceraCorreo(clinica = ''): Promise<string> {
  const base = env().APP_URL.replace(/\/$/, '');
  const ruta = (await logoDeGrupo('correos', 'clinic_icono_path')) || (await logoDeGrupo('correos'));
  if (!base || !ruta) return '';
  const nombre = clinica || (await cfgTexto('clinic_nombre_com', '')) || (await cfgTexto('clinic_name', '')) || 'Ecognia';
  const src = `${base}/api/publico/logo?r=${encodeURIComponent(ruta)}`;
  return `<table role="presentation" style="margin:0 auto 12px;border-collapse:collapse"><tr><td style="padding:0 10px 0 0;vertical-align:middle"><img src="${h(src)}" alt="" width="40" height="40" style="display:block;width:40px;height:40px;object-fit:contain;border-radius:8px"></td><td style="vertical-align:middle;font:bold 15px Arial,sans-serif;color:#1e293b">${h(nombre)}</td></tr></table>`;
}
