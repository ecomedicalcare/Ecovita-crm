import type { AmbitoDoc, TipoDoc } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';

/**
 * Tipos de documento (im_tipos de includes/indicaciones_helpers.php). Prefijos de Ecognia (decisión de Carlos): REC receta,
 * OES orden de estudio de imagen, OLB laboratorio, REF referimiento (interconsulta); los demás siguen como el CRM. Los
 * documentos viejos (LAB, IMG, INT…) conservan su número. Las plantillas de Configuración › Indicación médica aportan su
 * texto, color, símbolo y título; las que no son de fábrica se vuelven tipos propios y van a Recetas o a Órdenes según su «ambito» (migración 020).
 */
type Base = Omit<TipoDoc, 'clave' | 'propia' | 'emoji' | 'texto'>;
export const BASE: Record<string, Base> = {
  imagen: { label: 'Estudios', corto: 'Estudio', ico: 'scan-line', color: '#4f46e5', prefijo: 'OES', simbolo: 'Rx', titulo: 'Orden de Estudios de Imagen', ambito: 'ordenes' },
  laboratorio: { label: 'Laboratorio', corto: 'Lab', ico: 'flask-conical', color: '#0284c7', prefijo: 'OLB', simbolo: 'Lx', titulo: 'Orden de Laboratorio', ambito: 'ordenes' },
  interconsulta: { label: 'Referimientos', corto: 'Referim.', ico: 'stethoscope', color: '#7c3aed', prefijo: 'REF', simbolo: 'Ic', titulo: 'Solicitud de Interconsulta', ambito: 'ordenes' },
  reposo: { label: 'Reposo', corto: 'Reposo', ico: 'bed', color: '#d97706', prefijo: 'REP', simbolo: 'Rp', titulo: 'Indicación de Reposo', ambito: 'recetas' },
  dieta: { label: 'Dieta', corto: 'Dieta', ico: 'salad', color: '#059669', prefijo: 'DIE', simbolo: 'Dt', titulo: 'Indicaciones Dietéticas', ambito: 'recetas' },
  general: { label: 'General', corto: 'General', ico: 'clipboard-list', color: '#475569', prefijo: 'IM', simbolo: 'Ix', titulo: 'Indicación Médica', ambito: 'recetas' },
  receta: { label: 'Receta', corto: 'Receta', ico: 'pill', color: '#e11d48', prefijo: 'REC', simbolo: 'Tx', titulo: 'Receta Médica', ambito: 'recetas' },
};
export const SIMBOLOS_FIJOS = ['receta', 'general'];

let cache: { t: TipoDoc[]; hasta: number } | null = null;
export const olvidarTipos = () => { cache = null; };

export async function tiposDoc(): Promise<TipoDoc[]> {
  if (cache && cache.hasta > Date.now()) return cache.t;
  const t = new Map<string, TipoDoc>(Object.entries(BASE).map(([clave, b]) => [clave, { ...b, clave, propia: false, emoji: '', texto: '' }]));
  // Prefijos propios de la clínica (Personalizar › Prefijo): prefijo_doc_<tipo>; los números viejos conservan el suyo
  for (const [k, x] of t) { const pf = (await cfgTexto(`prefijo_doc_${k}`, '').catch(() => '')).trim().toUpperCase(); if (/^[A-Z]{2,6}$/.test(pf)) x.prefijo = pf; }
  const orden = new Map<string, number>();
  try {
    for (const p of await sel<Record<string, string | null>>(`SELECT * FROM documentos.indicacion_plantillas
        WHERE coalesce(activo, true) AND deleted_at IS NULL ORDER BY orden, id`)) {
      const k = String(p.clave ?? '').toLowerCase().replace(/[^a-z0-9_]/g, '');
      if (!k || orden.has(k)) continue;
      orden.set(k, Number(p.orden) || 0);
      const color = /^#[0-9a-f]{6}$/i.test(p.color ?? '') ? p.color!.toLowerCase() : null;
      const simbolo = (p.simbolo ?? '').trim().slice(0, 3) || null, titulo = (p.titulo ?? '').trim().slice(0, 80) || null;
      const x = t.get(k);
      if (x) {
        Object.assign(x, { ...(color && { color }), ...(simbolo && { simbolo }), ...(titulo && { titulo }) });
        if (!SIMBOLOS_FIJOS.includes(k)) Object.assign(x, { texto: p.texto ?? '', emoji: p.icono ?? '' });
        continue;
      }
      const nombre = String(p.nombre ?? k);
      t.set(k, { clave: k, label: nombre, corto: nombre.slice(0, 12), ico: 'clipboard-list', color: color ?? '#0d9488', prefijo: 'IM', simbolo: simbolo ?? 'Ix',
        titulo: titulo ?? `Indicación Médica — ${nombre}`, ambito: p.ambito === 'ordenes' ? 'ordenes' : 'recetas', propia: true, emoji: p.icono ?? '', texto: p.texto ?? '' });
    }
  } catch { /* sin plantillas: solo los tipos de fábrica */ }
  // Órdenes primero (estudios, laboratorio, referimientos), luego los de fábrica y los propios, general y receta al final (como el
  // CRM); dentro de cada grupo, el orden que se eligió arrastrando en Plantillas.
  const lista = [...t.values()].sort((a, b) => peso(a) - peso(b) || (orden.get(a.clave) ?? 50) - (orden.get(b.clave) ?? 50));
  cache = { t: lista, hasta: Date.now() + 60_000 };
  return lista;
}
const peso = (x: TipoDoc) => (x.ambito === 'ordenes' ? 0 : x.clave === 'receta' ? 9 : x.clave === 'general' ? 8 : 4);

export async function tipoDoc(clave: string | null | undefined): Promise<TipoDoc> {
  const t = await tiposDoc();
  return t.find((x) => x.clave === clave) ?? t.find((x) => x.clave === 'general')!;
}
export const tiposDe = async (ambito: AmbitoDoc | '') => (await tiposDoc()).filter((x) => !ambito || x.ambito === ambito).map((x) => x.clave);
