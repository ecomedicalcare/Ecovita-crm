import type { Col, Fila, Mapa, TipoCol } from './tipos';

/**
 * Mapas compactos (los que genera tools/pg/generar.py): una tabla por línea, una columna por palabra.
 *   destino[=origen][?colTipo=valor][:tipo][>esquema.tabla[#legacyTabla]][@p]
 * - `=a.b`: el valor sale del JSON guardado en la columna `a` (campo `b`) — papelera de recetas.
 * - `=*a,b,c`: objeto con esas columnas (jsonb) — lo que la papelera guarda y la tabla no tiene.
 * - `?colTipo=valor`: solo si esa columna de MySQL tiene ese valor (referencias que apuntan a dos tablas).
 * - tipos: i entero · n número · b sí/no · f fecha · t fecha y hora · h hora · j json (sin tipo: texto).
 * - `>tabla`: llave foránea (se traduce al id nuevo); `#origen` si la tabla destino reúne dos orígenes.
 * - `@p`: la fila apuntada vino de una papelera (se busca por papelera_datos.id).
 */
const TIPOS: Record<string, TipoCol> = { i: 'int', n: 'num', b: 'bool', f: 'fecha', t: 'fechahora', h: 'hora', j: 'json' };
const TOKEN = /^(\w+)(?:=([\w.*,]+))?(?:\?(\w+)=(\w+))?(?::([a-z]))?(?:>([\w.]+)(?:#(\w+))?)?(@p)?$/;

function leerJson(v: unknown): Record<string, unknown> {
  if (v && typeof v === 'object') return v as Record<string, unknown>;
  try {
    const o = JSON.parse(String(v ?? ''));
    return o && typeof o === 'object' ? o : {};
  } catch {
    return {};
  }
}

export function columna(token: string): [string, Col] {
  const r = TOKEN.exec(token);
  if (!r) throw new Error(`Columna mal escrita en el mapa: ${token}`);
  const [, destino, origen, colTipo, valor, letra, ref, refTabla, deP] = r;
  const col: Col = {};
  if (letra) col.tipo = TIPOS[letra];
  if (ref) {
    col.ref = ref;
    if (refTabla) col.refTabla = refTabla;
    if (deP) col.refClave = "papelera_datos->>'id'";
  }
  const de = origen ?? destino!;
  if (de.startsWith('*')) {
    const lista = de.slice(1).split(',');
    col.tipo = 'json';
    col.fn = (f: Fila) => Object.fromEntries(lista.map((k) => [k, f[k] ?? null]));
  } else if (de.includes('.')) {
    const [base, campo] = de.split('.') as [string, string];
    col.fn = (f: Fila) => leerJson(f[base])[campo] ?? null;
  } else if (colTipo) {
    col.fn = (f: Fila) => (String(f[colTipo] ?? '') === valor ? f[de] : null);
  } else col.de = de;
  return [destino!, col];
}

/** Arma un Mapa a partir de su línea compacta. */
export function m(clave: string, titulo: string, origen: string, destino: string, spec: string, extra: Partial<Mapa> = {}): Mapa {
  const columnas = Object.fromEntries(spec.split(/\s+/).filter(Boolean).map(columna));
  const refs = Object.values(columnas).some((c) => !!c.ref);
  return { clave, titulo, origen, destino, columnas, refsCrudas: refs, ...extra };
}
