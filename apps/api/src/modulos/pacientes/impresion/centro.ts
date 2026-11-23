import type { CentroDoc } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import { env } from '@/lib/env';
import { imgPara } from '../../docmed/archivo';

/**
 * Datos del centro para el carnet y el membrete de los PDF = iv_pdf_ctx() + cfg_clinica() del CRM (mismas claves y
 * valores por defecto). El logo vive en el servidor del CRM: se descarga una vez (como máximo 600 KB, solo imágenes)
 * y se guarda en memoria 10 minutos para incrustarlo en el PDF. Si no se puede leer, el PDF sale sin logo.
 */
const TTL_MS = 10 * 60 * 1000;
const CLAVES = ['clinic_name', 'clinic_nombre_com', 'clinic_specialty', 'clinic_especialidad', 'clinic_address', 'clinic_phone', 'clinic_whatsapp',
  'clinic_website', 'clinic_email', 'clinic_rnc', 'clinic_logo_path', 'clinic_logo_white_path', 'hc_pdf_membrete', 'hc_texto_pie_pdf'];
let cache: { datos: CentroDoc; hasta: number } | null = null;
/** Olvida la caché (Configuraciones › Mi empresa acaba de guardar). */
export const olvidarCache = () => { cache = null; };

const limpiar = (p: string) => p.replace(/\\/g, '/').replace(/^\/+/, '');

async function logoComoData(ruta: string): Promise<string | null> {
  if (/^data:image\/(png|jpe?g|webp);base64,/.test(ruta)) return ruta.length > 800_000 ? null : ruta;
  if (!ruta || ruta.includes('..') || /^[a-z]+:/i.test(ruta)) return null;
  try {
    const r = await fetch(`${env().CRM_PUBLICO_URL.replace(/\/$/, '')}/${ruta}`, { signal: AbortSignal.timeout(5000) });
    const tipo = r.headers.get('content-type') ?? '';
    if (!r.ok || !/^image\/(png|jpe?g)/.test(tipo)) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    return buf.length > 600_000 ? null : `data:${tipo.split(';')[0]};base64,${buf.toString('base64')}`;
  } catch {
    return null;
  }
}

export async function centroDoc(): Promise<CentroDoc> {
  if (cache && cache.hasta > Date.now()) return cache.datos;
  const d: Record<string, string> = {};
  try {
    const filas = await sel<{ clave: string; valor: string | null }>('SELECT clave, valor FROM sistema.configuracion WHERE clave IN (:claves)', { claves: CLAVES });
    for (const { clave, valor } of filas) d[clave] = (valor ?? '').trim();
  } catch {
    /* sin la tabla: valores por defecto */
  }
  const v = (k: string, def = '') => d[k] || def;
  const logo = limpiar(await imgPara(v('clinic_logo_path', 'images/logoadmin.png')));
  const datos: CentroDoc = {
    nombre: v('clinic_name', v('clinic_nombre_com', 'ECOMEDICC')),
    especialidad: v('clinic_specialty', v('clinic_especialidad', 'Unidad Médica Diagnóstica')),
    direccion: v('clinic_address'),
    telefono: v('clinic_phone'),
    whatsapp: v('clinic_whatsapp'),
    web: v('clinic_website'),
    email: v('clinic_email'),
    rnc: v('clinic_rnc'),
    logo,
    logoBlanco: limpiar(await imgPara(v('clinic_logo_white_path'))),
    logoData: await logoComoData(logo),
    marcaAgua: !['0', 'false'].includes(v('hc_pdf_membrete', '1')),
    notaPie: v('hc_texto_pie_pdf', 'Documento confidencial de uso exclusivo del personal médico autorizado.').slice(0, 300),
  };
  cache = { datos, hasta: Date.now() + TTL_MS };
  return datos;
}
