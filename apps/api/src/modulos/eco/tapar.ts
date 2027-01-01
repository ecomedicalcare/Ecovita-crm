import { sel, uno } from '@/lib/pg';
import { NOMBRES_COMUNES } from './nombres';
import { normalizar } from './texto';

/**
 * eco-7b · Lo que se le tapa a la IA de pago en una conversación libre: nombres de personas, correos, cédulas, teléfonos y
 * expedientes. Cada uno sale como [nombre 1], [número 1]… y, cuando la IA contesta, Ecognia lo vuelve a poner: así una carta
 * para un paciente sale completa y su nombre nunca se fue. Los montos, fechas y porcentajes sí salen: sin ellos no hay cuentas.
 *
 * Es nombre lo que coincide con un paciente, un nombre común, y lo que va con mayúscula después de «paciente», «señora»…
 * Un personaje público («¿quién fue Juan Pablo Duarte?») pasa, salvo que un paciente se llame así.
 */
/** Nombres de personas que también son lugares o palabras de todos los días: solos, no se tapan. */
export const TAMBIEN_PALABRA = new Set(('santiago santo santos domingo francia cruz rosa luz sol mar leon flores blanco blanca negro castillo reyes paz rios mercedes dolores consuelo victoria milagros abril israel colon luna nova mota '
  + 'torres rojas marte feliz familia frias guerrero moreno gloria angel jesus amparo soledad esperanza carmen monte montero mora valle campo campos marina america asia africa roma paris florencia belen romana vega '
  + 'puerto plata samana azua bani moca bonao higuey barahona dominicana republica caribe mexico colombia venezuela espana cuba chile peru panama rico estados unidos para con sin por una uno los las del que como mas '
  + 'ley salud clinica medico medica doctor doctora paciente pacientes caro clara claro franco franca bueno buena rey justo justa delgado delgada calvo rubio pena pina olivo ramos rosario trinidad encarnacion asuncion concepcion mateo san santa').split(' '));
export const TRATO = new Set(['paciente', 'pacientes', 'senor', 'senora', 'senorita', 'sr', 'sra', 'srta', 'don', 'dona', 'dr', 'dra', 'doctor', 'doctora', 'lic', 'licda', 'ing', 'llama', 'llamado', 'llamada', 'nombre', 'cliente', 'estimado', 'estimada', 'querido', 'querida']);
export const UNEN = new Set(['de', 'del', 'la', 'las', 'los', 'y']);
/** Lo que se pregunta de alguien conocido. */
const PUBLICO = /\b(quien|quienes) (es|son|fue|fueron|era|eran|invento|descubrio|escribio|pinto|gano)\b|\b(biografia|historia|vida|obra|obras|poema|poemas|libro|libros|cancion|canciones|pelicula|peliculas|frase|frases|teoria|gobierno|presidente|hospital|calle|avenida|universidad|ley) (de|del)\b/;
export const MESES = /^(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|lunes|martes|miercoles|jueves|viernes|sabado|domingo)$/;

/** Lo que separa los grupos de una cédula o un teléfono, con los guiones que pone el celular. */
const SEP = '[-.\\s\\u2010-\\u2015]', num = (r: string): [RegExp, string] => [new RegExp(r.replaceAll('_', SEP), 'g'), 'número'];
const NUMEROS: [RegExp, string][] = [
  [/[\w.+-]+@[\w-]+\.[\w.]*\w/gu, 'correo'],
  [/(?<=\b(?:expediente|exp\.|cédula|cedula|pasaporte|carnet|nss|afiliado)\s*(?:n[oº°]?\.?|número|numero|#|:)?\s*#?)[\p{L}]{0,6}-?\d[\d-]{2,}/giu, 'número'],
  num('(?<!\\d)\\d{3}_?\\d{3}_?\\d{4}_?\\d(?!\\d)'),
  num('(?<!\\d)(?:\\+?1_?)?\\(?\\d{3}\\)?_{0,2}\\d{3}_?\\d{4}(?!\\d)'),
  [/(?<!\d)\+?\d{9,}(?!\d)/g, 'número'],
  // Siete cifras con una medida detrás son un rango («120-1500 cm/s»), no un teléfono
  [/(?<![\d-])\d{3}-\d{4}(?![\d-]|\s*(?:mm|cm|m\/s|[uµ]L|ng|ml|cc|mg|g|UI|UH|HU|Hz|ms|lpm|%))/g, 'número'],
];

const FECHA: [RegExp, string] = [/\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b|\b\d{4}-\d{2}-\d{2}\b/g, 'fecha'];

export interface Palabra { w: string; n: string; mayus: boolean; desde: number; hasta: number; corte: boolean }

export const palabras = (t: string): Palabra[] => {
  let previa = 0;
  return [...t.matchAll(/[\p{L}\p{M}'’]+/gu)].map((m) => {
    const p = { w: m[0], n: normalizar(m[0]).replaceAll(' ', ''), mayus: /^\p{Lu}/u.test(m[0]), desde: m.index, hasta: m.index + m[0].length, corte: !/^(?:\.?\s*|-)$/.test(t.slice(previa, m.index)) };
    previa = p.hasta;
    return p;
  });
};

/** Las palabras de estos textos que son parte del nombre de algún paciente. Si la base no contesta, falla: no sale nada. */
async function dePacientes(textos: readonly string[]): Promise<ReadonlySet<string>> {
  const p = [...new Set(textos.flatMap((t) => palabras(t).map((x) => x.n)))].filter((n) => n.length > 2 && !UNEN.has(n)).slice(0, 8000);
  if (!p.length) return new Set();
  const f = await sel<{ p: string }>(`SELECT DISTINCT w AS p FROM clinico.pacientes x,
      regexp_split_to_table(sistema.sin_tildes(x.nombre || ' ' || coalesce(x.apellido, '')), '[ -]+') AS w WHERE w = ANY (:p::text[])`, { p });
  return new Set(f.map((x) => x.p));
}
const hayPaciente = async (todas: string[]) => !!(await uno(`SELECT 1 AS si FROM clinico.pacientes x
  WHERE regexp_split_to_array(sistema.sin_tildes(x.nombre || ' ' || coalesce(x.apellido, '')), '[ -]+') @> :n::text[] LIMIT 1`, { n: todas }));

/** Los nombres de un texto, tal como están escritos. */
export async function nombresDe(t: string, pac: ReadonlySet<string>): Promise<string[]> {
  const ps = palabras(t), out: string[] = [], todoMayus = t === t.toUpperCase();
  const conocido = (x: Palabra) => pac.has(x.n) || NOMBRES_COMUNES.has(x.n);
  for (let i = 0; i < ps.length; i++) {
    const trato = i > 0 && TRATO.has(ps[i - 1]!.n) && !ps[i]!.corte, a = ps[i]!;
    const empieza = conocido(a) ? !(MESES.test(a.n) && !a.mayus) : trato && a.mayus && !todoMayus && !TRATO.has(a.n) && !UNEN.has(a.n);
    if (!empieza) continue;
    let j = i;
    // «María de la Cruz Zorrilla»: sigue mientras haya nombres, o mayúsculas, unidos por «de la»
    for (let k = i + 1; k < ps.length && !ps[k]!.corte && k - j <= 3; k++) {
      const s = ps[k]!;
      if (UNEN.has(s.n)) continue;
      if (conocido(s) || (s.mayus && !todoMayus)) j = k; else break;
    }
    const grupo = ps.slice(i, j + 1), solo = grupo.length === 1;
    if (solo && !trato && (TAMBIEN_PALABRA.has(a.n) || (!a.mayus && a.n.length < 4))) continue;
    // «Santo Domingo», «Puerto Plata», «San Francisco de Macorís»: lugares
    if (!trato && grupo.every((x) => TAMBIEN_PALABRA.has(x.n) || UNEN.has(x.n))) { i = j; continue; }
    const con = grupo.filter((x) => !UNEN.has(x.n)).map((x) => x.n);
    if (!solo && PUBLICO.test(normalizar(t.slice(Math.max(0, a.desde - 60), a.desde))) && !(await hayPaciente(con))) { i = j; continue; }
    out.push(t.slice(a.desde, ps[j]!.hasta));
    i = j;
  }
  return out;
}

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const MARCA = /\[(?:nombre|número|correo|fecha) \d+\]/g;
export interface Tapado { propios: string[]; ajenos: string[]; /** Cuántos datos distintos se taparon. */ cuantos: number; devolver: (t: string) => string }
/** Otra forma de buscar los nombres (la clínica, ia/tapar-clinico.ts) y documentos que se sabe que van tapados. */
export interface ComoTapar { buscar?: (t: string, pac: ReadonlySet<string>) => Promise<string[]>; documentos?: readonly string[]; /** En un informe también las fechas (auditoría de seguridad, Nivel 4). */ fechas?: boolean }

/** Tapa lo mismo con la misma marca en toda la conversación. `propios` = lo que escribió la persona; `ajenos`, lo que contestó la IA. */
export async function tapar(propios: readonly string[], ajenos: readonly string[] = [], { buscar = nombresDe, documentos = [], fechas = false }: ComoTapar = {}): Promise<Tapado> {
  const marca = new Map<string, string>(), real = new Map<string, string>(), cuenta: Record<string, number> = {};
  const poner = (que: string, tipo: string) => {
    const k = `${tipo}:${normalizar(que) || que}`;
    if (!marca.has(k)) { const m = `[${tipo} ${(cuenta[tipo] = (cuenta[tipo] ?? 0) + 1)}]`; marca.set(k, m); real.set(m, que); }
    return marca.get(k)!;
  };
  const fijos = documentos.map((d) => d.trim()).filter((d) => d.replace(/[^\p{L}\d]/gu, '').length >= 5).map((d): [RegExp, string] => [new RegExp(`(?<![\\p{L}\\d])${[...d.replace(/[^\p{L}\d]/gu, '')].join(`${SEP}?`)}(?![\\p{L}\\d])`, 'giu'), 'número']);
  const numeros = (t: string) => [...fijos, ...(fechas ? [FECHA] : []), ...NUMEROS].reduce((s, [re, tipo]) => s.replace(re, (x) => poner(x, tipo)), t);
  const limpios = (l: readonly string[]) => l.map((t) => numeros(t.replace(/\[(nombre|número|correo|fecha) \d+\]/g, '[$1]')));
  // Lo que contestó la IA vuelve con los nombres puestos: se buscan también ahí, que el mensaje que los trajo pudo quedar fuera del hilo
  const sinNum = limpios(propios), suyos = limpios(ajenos), todos = [...sinNum, ...suyos];
  const pac = await dePacientes(todos), nombres: string[] = [];
  for (const t of todos) nombres.push(...(await buscar(t, pac)));
  // Los más largos primero: «Ana Pérez» antes que «Ana»
  const unicos = [...new Set(nombres)].sort((a, b) => b.length - a.length);
  for (const n of unicos) poner(n, 'nombre');
  const quitar = (t: string) => unicos.reduce((s, n) => s.replace(new RegExp(`(?<![\\p{L}\\p{M}])${escapar(n)}(?![\\p{L}\\p{M}])`, 'gu'), () => poner(n, 'nombre')), t);
  return { propios: sinNum.map(quitar), ajenos: suyos.map(quitar), cuantos: real.size, devolver: (t) => t.replace(MARCA, (m) => real.get(m) ?? m) };
}
