import { prefijoCert } from '@ecovita/shared';
import { cfgTexto } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { BASE, olvidarTipos } from '../docmed/tipos';
import { cfgPuede, err, s, type Quien } from './comun';
import { ponerCfg } from './escribir';

/**
 * Personalizar › Prefijo (propuesta aprobada por Carlos): los prefijos de los documentos de la clínica en un solo lugar,
 * con su ejemplo. Recetas y órdenes (Plantillas, permiso de «indicaciones») y Certificados se editan aquí; el expediente
 * (formato con fichas), PACS, Ítems y Documentos legales se muestran con el lugar donde se cambian o como fijos.
 */
export interface FilaPrefijo { k: string; nombre: string; prefijo: string; defecto: string; ejemplo: string; editable: boolean; nota: string; ruta?: string }
const anio = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 4);

export async function leerPrefijos(q: Quien): Promise<{ filas: FilaPrefijo[] }> {
  const y = anio(), doc = cfgPuede(q, 'indicaciones'), cert = cfgPuede(q, 'certificados'), f: FilaPrefijo[] = [];
  for (const [k, b] of Object.entries(BASE)) {
    const p = ((await cfgTexto(`prefijo_doc_${k}`, '')).trim().toUpperCase()) || b.prefijo;
    f.push({ k: `doc:${k}`, nombre: b.titulo, prefijo: p, defecto: b.prefijo, ejemplo: `${p}-${y}-0001`, editable: doc, nota: doc ? '' : 'Necesitas el permiso de Plantillas (Indicación médica)' });
  }
  const pc = (await cfgTexto('cert_prefijo', '')) || 'CERT';
  f.push({ k: 'cert', nombre: 'Certificado médico', prefijo: pc, defecto: 'CERT', ejemplo: `${pc}-${y}-000001`, editable: cert, nota: 'El formato completo (año, mes, dígitos) se ajusta en Certificados', ruta: '/configuracion/documentos?s=certificados' });
  const hc = (await cfgTexto('hc_expediente_formato', '')) || 'HC-{YYYY}-{NNNNN}';
  f.push({ k: 'hc', nombre: 'Expediente de historia clínica', prefijo: hc, defecto: 'HC-{YYYY}-{NNNNN}', ejemplo: hc.replace('{YYYY}', y).replace('{YY}', y.slice(2)).replace(/\{N+\}/, (m) => '1'.padStart(m.length - 2, '0')), editable: false, nota: 'Formato con fichas en Historia Clínica', ruta: '/configuracion/documentos?s=hc' });
  f.push({ k: 'pacs', nombre: 'Estudio PACS', prefijo: 'MODALIDAD', defecto: 'MODALIDAD', ejemplo: `ECO-${y}-000001`, editable: false, nota: 'Lleva la modalidad del estudio (ECO, RX, TAC, RMN)' });
  f.push({ k: 'items', nombre: 'Ítem del catálogo', prefijo: 'ITM', defecto: 'ITM', ejemplo: 'ITM-00001', editable: false, nota: 'Numeración en Ítems › Clasificación y numeración', ruta: '/item?clasificacion=1' });
  f.push({ k: 'dl', nombre: 'Documento médico-legal', prefijo: 'DL', defecto: 'DL', ejemplo: `DL-${y}-000001`, editable: false, nota: 'Fijo' });
  return { filas: f };
}

export async function guardarPrefijos(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const v = (i.valores ?? {}) as Record<string, unknown>, doc: { clave: string; valor: string; tipo: 'string' }[] = [];
  const usados = new Map<string, string>();
  for (const [k, b] of Object.entries(BASE)) usados.set(b.prefijo, k);
  for (const [k, x] of Object.entries(v)) {
    if (!k.startsWith('doc:')) continue;
    const t = k.slice(4), b = BASE[t];
    if (!b) continue;
    if (!cfgPuede(q, 'indicaciones')) throw err('Necesitas el permiso de Plantillas para cambiar los prefijos de recetas y órdenes.', 403, 'sin_permiso');
    const pf = s(x).trim().toUpperCase();
    if (!/^[A-Z]{2,6}$/.test(pf)) throw err(`«${pf || '(vacío)'}» no sirve: usa de 2 a 6 letras, sin números ni signos.`);
    doc.push({ clave: `prefijo_doc_${t}`, valor: pf === b.prefijo ? '' : pf, tipo: 'string' });
  }
  // Dos tipos no pueden compartir prefijo (sus números chocarían)
  const finales = Object.entries(BASE).map(([t, b]) => doc.find((d) => d.clave === `prefijo_doc_${t}`)?.valor || b.prefijo);
  const rep = finales.find((x, n) => finales.indexOf(x) !== n);
  if (rep) throw err(`El prefijo «${rep}» está repetido: cada tipo de documento necesita el suyo.`);
  let n = 0;
  if (doc.length) { n += await ponerCfg(q, 'indicaciones', doc, `Prefijos de recetas y órdenes: ${doc.length}`, p); olvidarTipos(); }
  if ('cert' in v) {
    if (!cfgPuede(q, 'certificados')) throw err('No tienes permiso para configurar Certificados.', 403, 'sin_permiso');
    n += await ponerCfg(q, 'certificados', [{ clave: 'cert_prefijo', valor: prefijoCert(s(v.cert)), tipo: 'string' }], 'Prefijo de certificados', p);
  }
  return { mensaje: n ? 'Prefijos guardados. Los documentos nuevos ya salen con ellos; los anteriores conservan su número.' : 'No había cambios.' };
}
