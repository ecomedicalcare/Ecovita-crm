import { z } from 'zod';
import { LISTA_UNIDADES, convertir, numeroInforme, volumenElipsoide, type UnidadPacs } from './unidades.js';

/**
 * inf-1 (plan-informe-pacs §A3, Carlos 21-dic-2026): campos para llenar dentro del texto del informe y de las plantillas.
 * Viajan en el HTML como `<span data-campo="{json}">texto visible</span>`: el JSON es la fuente de verdad (el texto
 * visible se rehace desde él) y se valida con este esquema en la web y en la API. Claves cortas para no inflar el HTML.
 */
export const CLAVES_DATO = {
  paciente: 'Paciente', edad: 'Edad', sexo: 'Sexo', lado: 'Lado', fecha: 'Fecha del estudio', indicacion: 'Indicación clínica',
  solicitante: 'Médico solicitante', estudio: 'Estudio', modalidad: 'Modalidad',
} as const;
export type ClaveDato = keyof typeof CLAVES_DATO;
export type DatosCampo = Partial<Record<ClaveDato, string>>;

const unidad = z.enum(LISTA_UNIDADES as [UnidadPacs, ...UnidadPacs[]]);
const num = z.number().finite();
const rango = z.object({ min: num, max: num, u: unidad }).refine((r) => r.min <= r.max, 'Rango invertido');
const base = {
  id: z.string().regex(/^[a-z0-9_-]{1,24}$/i),
  /** Etiqueta para el índice y el aviso antes de firmar. */ et: z.string().max(60).optional(),
  /** Obligatorio: no se firma vacío sin confirmar. */ ob: z.boolean().optional(),
  /** Ayuda corta que se ve al llenarlo. */ ay: z.string().max(120).optional(),
};
const conUnidad = { u: z.array(unidad).min(1).max(6), un: unidad, r: rango.optional(), dec: z.number().int().min(0).max(3).optional() };

export const campoSchema = z.discriminatedUnion('t', [
  z.object({ ...base, t: z.literal('lista'), op: z.array(z.string().min(1).max(60)).min(1).max(30), d: z.number().int().min(0).nullable(), libre: z.boolean(), v: z.string().max(120).nullable() }),
  z.object({ ...base, t: z.literal('numero'), ...conUnidad, v: num.nullable() }),
  z.object({ ...base, t: z.literal('medida3d'), ...conUnidad, v: z.tuple([num.nullable(), num.nullable(), num.nullable()]), vol: z.boolean() }),
  z.object({ ...base, t: z.literal('texto'), max: z.number().int().min(1).max(200), v: z.string().max(200).nullable() }),
  z.object({ ...base, t: z.literal('dato'), k: z.enum(Object.keys(CLAVES_DATO) as [ClaveDato, ...ClaveDato[]]), v: z.string().max(200).nullable() }),
]).superRefine((c, ctx) => {
  if ((c.t === 'numero' || c.t === 'medida3d') && !c.u.includes(c.un)) ctx.addIssue({ code: 'custom', message: 'La unidad elegida no está permitida' });
  if (c.t === 'lista' && c.d !== null && c.d >= c.op.length) ctx.addIssue({ code: 'custom', message: 'La opción por defecto no existe' });
});
export type CampoPacs = z.infer<typeof campoSchema>;

const VACIO = '___';
const dec = (c: { dec?: number }) => c.dec ?? 2;
const n = (v: number | null, c: { dec?: number }) => (v === null ? VACIO : numeroInforme(Number(v.toFixed(dec(c)))));

/** Volumen del campo de medida 3D (si lo pide y están las 3 medidas). */
export const volumenCampo = (c: CampoPacs) => (c.t === 'medida3d' && c.vol ? volumenElipsoide(c.v, c.un) : null);

/** Lo que se lee en la hoja y lo que queda en el informe firmado. */
export function textoDeCampo(c: CampoPacs): string {
  switch (c.t) {
    case 'lista': case 'texto': return c.v?.trim() || VACIO;
    case 'dato': return c.v?.trim() || `[${CLAVES_DATO[c.k]}]`;
    case 'numero': return `${n(c.v, c)} ${c.un}`;
    case 'medida3d': {
      const vol = volumenCampo(c);
      return `${c.v.map((x) => n(x, c)).join(' × ')} ${c.un}${vol === null ? '' : ` (volumen ${numeroInforme(vol)} ml)`}`;
    }
  }
}

/** ¿Tiene valor? (ámbar en la hoja si no). */
export function llenado(c: CampoPacs): boolean {
  if (c.t === 'numero') return c.v !== null;
  if (c.t === 'medida3d') return c.v.every((x) => x !== null);
  return !!c.v?.trim();
}

/** ¿Algún valor se sale del rango de referencia? Se compara en la unidad del rango. */
export function fueraDeRango(c: CampoPacs): boolean {
  if ((c.t !== 'numero' && c.t !== 'medida3d') || !c.r) return false;
  const r = c.r;
  return (c.t === 'numero' ? [c.v] : c.v).some((x) => {
    if (x === null) return false;
    const y = convertir(x, c.un, r.u, 6);
    return y !== null && (y < r.min || y > r.max);
  });
}

/** Cambia la unidad elegida convirtiendo lo escrito (mm ↔ cm); si no es convertible o no está permitida, no cambia. */
export function cambiarUnidad<C extends CampoPacs>(c: C, nueva: UnidadPacs): C {
  if ((c.t !== 'numero' && c.t !== 'medida3d') || !c.u.includes(nueva)) return c;
  const pasar = (x: number | null) => (x === null ? null : convertir(x, c.un, nueva, dec(c)));
  if (c.t === 'numero') { const v = pasar(c.v); return v === null && c.v !== null ? c : { ...c, un: nueva, v }; }
  const v = c.v.map(pasar) as [number | null, number | null, number | null];
  return v.some((x, i) => x === null && c.v[i] !== null) ? c : { ...c, un: nueva, v };
}

/** Campo recién insertado: la lista arranca con su opción por defecto puesta (cuenta como llenado). */
export function campoNuevo(c: CampoPacs): CampoPacs {
  return c.t === 'lista' && c.v === null && c.d !== null ? { ...c, v: c.op[c.d] ?? null } : c;
}

export const leerCampo = (json: unknown): CampoPacs | null => {
  try { const r = campoSchema.safeParse(typeof json === 'string' ? JSON.parse(json) : json); return r.success ? r.data : null; } catch { return null; }
};

/** inf-3: tipos de campo que arma el constructor, con su nombre para la persona. */
export const TIPOS_CAMPO = { lista: 'Lista de opciones', numero: 'Número con unidad', medida3d: 'Medida 3D (largo × ancho × profundidad)', texto: 'Texto corto', dato: 'Dato del estudio' } as const;
export type TipoCampoPacs = keyof typeof TIPOS_CAMPO;

/** inf-3: un campo nuevo del tipo pedido, vacío y válido (lo que el constructor muestra al elegir el tipo). */
export function campoDeTipo(t: TipoCampoPacs, id: string): CampoPacs {
  switch (t) {
    case 'lista': return { id, t, op: ['normal', 'alterado'], d: 0, libre: true, v: 'normal' };
    case 'numero': return { id, t, u: ['cm', 'mm'], un: 'cm', v: null };
    case 'medida3d': return { id, t, u: ['cm', 'mm'], un: 'cm', v: [null, null, null], vol: true };
    case 'texto': return { id, t, max: 80, v: null };
    case 'dato': return { id, t, k: 'edad', v: null };
  }
}

/** inf-3: cambia el tipo de un campo conservando su id, etiqueta, ayuda y si es obligatorio. */
export function cambiarTipo(c: CampoPacs, t: TipoCampoPacs): CampoPacs {
  if (c.t === t) return c;
  const { id, et, ob, ay } = c;
  return { ...campoDeTipo(t, id), ...(et ? { et } : {}), ...(ob ? { ob } : {}), ...(ay ? { ay } : {}) };
}

/** inf-3: un id corto para un campo nuevo que no choque con los ya usados en la hoja. */
export function idCampo(usados: Iterable<string>): string {
  const ya = new Set(usados);
  for (let i = 1; ; i++) { const id = `c${i}`; if (!ya.has(id)) return id; }
}
