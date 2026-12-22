import { campoSchema, type CampoPacs } from './campos.js';
import { htmlCampo } from './hoja.js';
import { LISTA_UNIDADES, UNIDADES_PACS, type UnidadPacs } from './unidades.js';

/**
 * ia-inf-1 (plan-informe-pacs §C1): la IA nunca inventa números. Donde iría una medida o una elección que no se le dio,
 * escribe una marca y aquí se convierte en un campo de la hoja (queda en ámbar hasta que el médico lo llena con Tab):
 *   [[medida: Lóbulo derecho | mm]]                 número con su unidad (y las de su magnitud: mm ↔ cm)
 *   [[medida3d: Tiroides lóbulo derecho | mm]]      tres medidas con volumen
 *   [[opcion: Ecogenicidad | homogénea / heterogénea]]  lista de opciones (se puede escribir otra)
 *   [[texto: Localización]]                         texto corto
 * Una marca que no se entiende queda como texto entre corchetes, para que se vea y se corrija.
 */
export const MARCA_IA_RE = /\[\[\s*(medida3d|medida|opcion|texto)\s*:\s*([^|\]]{1,60}?)\s*(?:\|\s*([^\]]{1,400}?)\s*)?\]\]/gi;

const ENT: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#039;': "'", '&#39;': "'", '&nbsp;': ' ' };
const plano = (t: string) => t.replace(/&(amp|lt|gt|quot|#039|#39|nbsp);/g, (e) => ENT[e] ?? e).replace(/<[^>]*>/g, '').trim();

/** Unidades que se ofrecen junto a la pedida: las de su misma magnitud (mm → mm y cm). */
function unidades(u0: string): UnidadPacs[] | null {
  const u = u0.trim().toLowerCase().replace(/^cc$/, 'ml') as UnidadPacs;
  if (!LISTA_UNIDADES.includes(u)) return null;
  return [u, ...LISTA_UNIDADES.filter((x) => x !== u && UNIDADES_PACS[x].magnitud === UNIDADES_PACS[u].magnitud && x !== 'cc')];
}

/** Una marca → campo válido, o null si no cumple el esquema. */
export function campoDeMarca(tipo: string, etiqueta: string, resto: string, id: string): CampoPacs | null {
  const et = plano(etiqueta).slice(0, 60), r = plano(resto ?? '');
  let c: unknown = null;
  const t = tipo.toLowerCase();
  if (t === 'medida' || t === 'medida3d') {
    const u = unidades(r || 'mm');
    if (!u) return null;
    c = t === 'medida' ? { id, t: 'numero', et, u, un: u[0], v: null } : { id, t: 'medida3d', et, u, un: u[0], v: [null, null, null], vol: u[0] === 'mm' || u[0] === 'cm' };
  } else if (t === 'opcion') {
    const op = [...new Set(r.split(/\s*\/\s*/).map((o) => o.slice(0, 60)).filter(Boolean))].slice(0, 30);
    if (op.length < 2) return null;
    c = { id, t: 'lista', et, op, d: null, libre: true, v: null };
  } else c = { id, t: 'texto', et, max: 120, v: null };
  const p = campoSchema.safeParse(c);
  return p.success ? p.data : null;
}

/** Cambia las marcas de un HTML (ya limpio) por campos. `prefijo` hace únicos los id entre secciones. */
export function camposDeIa(html: string, prefijo: string): string {
  let n = 0;
  return String(html ?? '').replace(MARCA_IA_RE, (todo, tipo: string, et: string, resto: string) => {
    const c = campoDeMarca(tipo, et, resto, `${prefijo}${++n}`.slice(0, 24));
    return c ? htmlCampo(c) : todo;
  });
}
