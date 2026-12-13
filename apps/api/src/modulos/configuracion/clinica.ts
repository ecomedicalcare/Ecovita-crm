import { anotar } from '@/lib/http';
import { BOOLS_CLINICA, IMAGENES_CLINICA, NUMEROS_CLINICA, OPCIONES_CLINICA, TEXTOS_CLINICA, type AjustesClinica, type DatosClinicaCfg, type ImagenClinica } from '@ecovita/shared';
import { guardarArchivo } from '@/lib/archivos';
import { uno } from '@/lib/pg';
import { cfgBool, cfgNum, cfgTexto } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { PREFIJO_PROPIA, imgPara } from '../docmed/archivo';
import { cfgPuede, err, exigirCfg, limpio, s, type Quien } from './comun';
import { ponerCfg, type FilaCfg } from './escribir';

/**
 * Mi empresa › Datos y logos / Firma y sello = pestaña Clínica de configuracion.php (guardar_clinica, remover_logo y
 * configuracion-sello-legal.php). Mismas claves de configuracion_clinica, mismos valores por defecto y límites.
 * Los logos del menú son los de la marca propia de Ecognia (marca_*): vacíos = marca Ecognia (plan-modulos-nuevos §6).
 */
const DEF: Partial<Record<string, string>> = {
  clinic_nombre_com: 'Ecognia', clinic_especialidad: 'Medicina General', clinic_website: '', clinic_director_cargo: 'Director Médico',
};
const MAX: Partial<Record<string, number>> = { clinic_address: 1000, clinic_maps_url: 500, clinic_habilitacion: 60 };
const ETIQUETA: Record<string, string> = {
  clinic_name: 'nombre legal', clinic_nombre_com: 'nombre comercial', clinic_rnc: 'RNC', clinic_address: 'dirección', clinic_phone: 'teléfono',
  clinic_whatsapp: 'WhatsApp', clinic_email: 'correo', clinic_maps_url: 'ubicación en el mapa', clinic_habilitacion: 'habilitación MSP', clinic_slogan: 'slogan', clinic_director: 'director', clinic_sello_size_mm: 'tamaño del sello',
  clinic_logo_mostrar: 'logo en PDF', clinic_sello_mostrar: 'sello en documentos', clinic_sello_legal_mostrar: 'sello en documentos legales',
  clinic_logo_alinear: 'posición del logo', clinic_logo_width_mm: 'ancho del logo', clinic_logo_height_mm: 'alto del logo',
};
const nombreDe = (k: string) => ETIQUETA[k] ?? (k in IMAGENES_CLINICA ? IMAGENES_CLINICA[k as ImagenClinica][0].toLowerCase() : k.replace(/^clinic_/, '').replace(/_/g, ' '));
const describir = (claves: string[]) => `Clínica: ${claves.slice(0, 4).map(nombreDe).join(', ')}${claves.length > 4 ? ` y ${claves.length - 4} más` : ''}`;

export async function leerClinica(q: Quien): Promise<DatosClinicaCfg> {
  const a: Record<string, string | number | boolean> = {};
  for (const k of TEXTOS_CLINICA) a[k] = await cfgTexto(k, DEF[k] ?? '');
  for (const [k, [min, max, d]] of Object.entries(NUMEROS_CLINICA)) a[k] = Math.round(await cfgNum(k, d, min, max));
  for (const k of BOOLS_CLINICA) a[k] = await cfgBool(k, true);
  for (const [k, ops] of Object.entries(OPCIONES_CLINICA)) { const v = await cfgTexto(k, ops[0]); a[k] = (ops as readonly string[]).includes(v) ? v : ops[0]; }
  const imagenes = {} as Record<ImagenClinica, string | null>;
  for (const k of Object.keys(IMAGENES_CLINICA) as ImagenClinica[]) imagenes[k] = (await imgPara(await cfgTexto(k, ''))) || null;
  const u = await uno<{ fecha: string; por: string }>(`SELECT to_char(a.creado_en AT TIME ZONE 'America/Santo_Domingo', 'DD/MM/YYYY HH24:MI') AS fecha,
      coalesce((SELECT coalesce(nullif(x.nombre, ''), x.usuario) FROM seguridad.usuarios x WHERE x.id = a.usuario_id), '') AS por
    FROM sistema.auditoria a WHERE a.modulo = 'configuracion' AND a.accion = 'cfg:clinica' ORDER BY a.creado_en DESC LIMIT 1`).catch(anotar('configuracion/clinica', null));
  return { ajustes: a as AjustesClinica, imagenes, ultimo: u ?? null, puede: cfgPuede(q, 'clinica') };
}

/** Un valor validado como en guardar_clinica (null = no se acepta). */
function valor(k: string, v: unknown): FilaCfg | null {
  if ((TEXTOS_CLINICA as readonly string[]).includes(k)) {
    let t = limpio(v, MAX[k] ?? 255);
    if (k === 'clinic_email') t = t.replace(/[^\w.!#$%&'*+/=?^`{|}~@-]/g, '');
    if (k === 'clinic_maps_url' && t && !/^https?:\/\/\S+$/i.test(t)) t = '';
    return { clave: k, valor: t, tipo: k === 'clinic_address' ? 'text' : 'string' };
  }
  if (k in NUMEROS_CLINICA) {
    const [min, max, d] = NUMEROS_CLINICA[k as keyof typeof NUMEROS_CLINICA];
    const n = Math.round(Number(v));
    return { clave: k, valor: String(Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : d), tipo: 'int' };
  }
  if (k in OPCIONES_CLINICA) { const ops = OPCIONES_CLINICA[k as keyof typeof OPCIONES_CLINICA] as readonly string[]; return { clave: k, valor: ops.includes(s(v)) ? s(v) : ops[0]!, tipo: 'string' }; }
  if ((BOOLS_CLINICA as readonly string[]).includes(k)) return { clave: k, valor: v === true || v === 1 || v === '1' ? '1' : '0', tipo: 'bool' };
  return null;
}

export async function guardarClinica(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirCfg(q, 'clinica');
  const aj = (i.ajustes ?? {}) as Record<string, unknown>;
  const filas = Object.entries(aj).map(([k, v]) => valor(k, v)).filter((f): f is FilaCfg => !!f);
  const nombre = filas.find((f) => f.clave === 'clinic_name');
  if (nombre && !nombre.valor) throw err('El nombre legal es obligatorio: aparece en facturas y documentos legales.');
  const n = await ponerCfg(q, 'clinica', filas, describir(filas.map((f) => f.clave)), p);
  return { mensaje: n ? 'Datos de la clínica guardados correctamente.' : 'No había cambios que guardar.', cambios: n };
}

/** Subir una imagen (logos hasta 2 MB; firma y sello hasta 1 MB, como el CRM). Ya llega achicada desde el navegador. */
export async function subirImagenClinica(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirCfg(q, 'clinica');
  const clave = s(i.clave) as ImagenClinica;
  if (!(clave in IMAGENES_CLINICA)) throw err('Clave no permitida.');
  const b64 = s(i.b64);
  if (!/^[A-Za-z0-9+/=]+$/.test(b64) || b64.length > 3_000_000) throw err('Imagen no válida (PNG, JPG o WEBP de menos de 2 MB).');
  const [titulo, privada] = IMAGENES_CLINICA[clave];
  const g = await guardarArchivo(`configuracion/${privada ? 'firmas' : 'logos'}`, Buffer.from(b64, 'base64'),
    { maxBytes: privada ? 1_048_576 : 2_097_152, aceptar: ['png', 'jpg', 'webp'] });
  await ponerCfg(q, 'clinica', [{ clave, valor: PREFIJO_PROPIA + g.ruta, tipo: 'string' }], `Clínica: ${titulo.toLowerCase()} actualizado`, p);
  return { imagen: await imgPara(PREFIJO_PROPIA + g.ruta), mensaje: `${titulo}: listo.` };
}

/** remover_logo: deja la clave vacía (el logo del menú vuelve a ser el de Ecognia). */
export async function quitarImagenClinica(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirCfg(q, 'clinica');
  const clave = s(i.clave) as ImagenClinica;
  if (!(clave in IMAGENES_CLINICA)) throw err('Clave no permitida.');
  const t = IMAGENES_CLINICA[clave][0];
  await ponerCfg(q, 'clinica', [{ clave, valor: '', tipo: 'string' }], `Clínica: ${t.toLowerCase()} quitado`, p);
  return { mensaje: `${t}: quitado.` };
}

/** Sello en documentos legales: se guarda al instante, como configuracion-sello-legal.php (20–55 mm). */
export async function selloLegal(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirCfg(q, 'clinica');
  const filas = [valor('clinic_sello_legal_mostrar', i.mostrar)!, valor('clinic_sello_legal_mm', i.mm)!];
  await ponerCfg(q, 'clinica', filas, 'Clínica: sello en documentos legales', p);
  return { mensaje: 'Sello de documentos legales guardado.' };
}
