import { AJUSTES_IM, MAX_TEXTO_IM, type AjustesIm, type ClaveAjusteIm } from '@ecovita/shared';
import { ej } from '@/lib/pg';
import { cfg, cfgTexto } from '../acceso/config';
import { IM_DEF } from '../docmed/envio';
import { txt } from '../docmed/util';

/**
 * Ajustes de Configuraciones › Indicación médica (guardar_indicaciones de configuracion-actions.php): reglas al emitir,
 * papel y PDF, enviar al paciente y recibo QR. Mismas claves de configuracion_clinica, mismos valores por defecto y
 * los mismos límites que el CRM. Lo que se guarda aquí lo leen Recetas, Órdenes, el envío, el recibo y el PDF.
 */
const DEF: Record<string, string> = {
  indicacion_vigencia_dias: '30', indicacion_max_medicamentos: '30', indicacion_requiere_diagnostico: '1', indicacion_alerta_controlados: '1',
  indicacion_controlados_doble_firma: '0', indicacion_pdf_firma: '1', indicacion_pdf_sello_medico: '1', indicacion_validar_firma_sello: '0',
  indicacion_instrucciones_default: '', indicacion_pdf_formato: 'carta', indicacion_pdf_marca_agua: '1', indicacion_pdf_marca_agua_alpha: '0.07',
  indicacion_pdf_columnas: '1', ...IM_DEF,
};
const CLAVES = Object.keys(AJUSTES_IM) as ClaveAjusteIm[];
const PAPELES = ['carta', 'media', 'a5'];
const acotar = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
const limpio = (v: unknown, max: number) => txt(String(v ?? '').replace(/\r\n/g, '\n'), max);

/** Valor ya validado, como lo deja el CRM al guardar (vigencia 1–365, máximo 1–30, logo de agua 3–20 %, papel…). */
function normal(k: ClaveAjusteIm, v: unknown): boolean | number | string {
  const tipo = AJUSTES_IM[k];
  if (tipo === 'b') return v === true || v === 1 || v === '1';
  if (k === 'indicacion_vigencia_dias') return acotar(Math.round(Number(v) || 30), 1, 365);
  if (k === 'indicacion_max_medicamentos') return acotar(Math.round(Number(v) || 30), 1, 30);
  if (k === 'indicacion_pdf_marca_agua_alpha') return Math.round(acotar(Number(v) || 0.07, 0.03, 0.2) * 100) / 100;
  if (k === 'indicacion_pdf_columnas') return Number(v) === 2 ? 2 : 1;
  if (k === 'indicacion_pdf_formato') return PAPELES.includes(String(v)) ? String(v) : 'carta';
  if (k === 'im_recibo_papel') return String(v) === '58' ? '58' : '80';
  if (k === 'im_recibo_qr') return String(v) === 'descarga' ? 'descarga' : 'validar';
  return limpio(v, MAX_TEXTO_IM[k] ?? 255);
}

/** Lo guardado (con los mismos respaldos del CRM: receta_vigencia_dias, receta_max_medicamentos, indicacion_formato_papel). */
export async function leerAjustes(): Promise<AjustesIm> {
  const out: Record<string, unknown> = {};
  for (const k of CLAVES) {
    let v: unknown = await cfg(k, undefined);
    if (v === undefined && k === 'indicacion_vigencia_dias') v = await cfg('receta_vigencia_dias', undefined);
    if (v === undefined && k === 'indicacion_max_medicamentos') v = await cfg('receta_max_medicamentos', undefined);
    if (k === 'indicacion_pdf_formato' && !PAPELES.includes(String(v ?? ''))) v = (await cfgTexto('indicacion_formato_papel', 'carta')) === 'media_carta' ? 'media' : 'carta';
    // Los textos vacíos de im_* valen el de siempre (im_env_cfg del CRM)
    if (k.startsWith('im_') && (v === undefined || v === '')) v = DEF[k];
    out[k] = normal(k, v === undefined ? DEF[k] : typeof v === 'boolean' ? (v ? '1' : '0') : v);
  }
  return out as AjustesIm;
}

/** Valores de fábrica para «El de siempre». */
export const porDefecto = (): Partial<AjustesIm> => Object.fromEntries(CLAVES.filter((k) => AJUSTES_IM[k] === 't').map((k) => [k, DEF[k] ?? ''])) as Partial<AjustesIm>;

/** Guarda solo las claves que cambiaron; devuelve cuántas. Como el CRM, el papel también deja indicacion_formato_papel. */
export async function guardarAjustes(uid: number, pedido: Record<string, unknown>): Promise<number> {
  const antes = await leerAjustes();
  const poner = (clave: string, valor: string, tipo: string) => ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en, actualizado_por)
      VALUES (:c, :v, :t, 'indicaciones', now(), :u) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, tipo = excluded.tipo, actualizado_en = now(), actualizado_por = :u`,
    { c: clave, v: valor, t: tipo, u: uid });
  let n = 0;
  for (const k of CLAVES) {
    if (!(k in pedido)) continue;
    const v = normal(k, pedido[k]);
    if (v === antes[k]) continue;
    const tipo = AJUSTES_IM[k] === 'b' ? 'bool' : k === 'indicacion_pdf_marca_agua_alpha' ? 'string' : AJUSTES_IM[k] === 'n' ? 'int' : 'string';
    await poner(k, typeof v === 'boolean' ? (v ? '1' : '0') : k === 'indicacion_pdf_marca_agua_alpha' ? Number(v).toFixed(2) : String(v), tipo);
    if (k === 'indicacion_pdf_formato') await poner('indicacion_formato_papel', v === 'media' ? 'media_carta' : 'carta', 'string');
    n++;
  }
  return n;
}
