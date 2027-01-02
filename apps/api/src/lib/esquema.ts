import { z } from 'zod';
import { leerObjeto } from './cuerpo';
import { HttpError } from './http';

/**
 * N3-03 · Lo que llega en el cuerpo pasa por un esquema antes de usarse: solo siguen los campos declarados, del tipo y el
 * largo esperados. Cada esquema escribe sus mensajes en español; las reglas de negocio siguen en el servicio.
 */
export const DATOS_INVALIDOS = 'Los datos enviados no son válidos.';

export function exigirEsquema<T extends z.ZodType>(esquema: T, datos: unknown): z.output<T> {
  const r = esquema.safeParse(datos);
  if (!r.success) throw new HttpError(400, r.error.issues[0]?.message || DATOS_INVALIDOS, 'datos_invalidos');
  return r.data;
}

/** Lee el cuerpo con tope (lib/cuerpo.ts) y lo valida. `max` en bytes: 20 KB bastan salvo para imágenes. */
export const leerCon = async <T extends z.ZodType>(req: Request, esquema: T, max?: number): Promise<z.output<T>> =>
  exigirEsquema(esquema, await leerObjeto(req, max));

/** Un texto que puede faltar (queda ''). Un objeto, una lista o algo más largo que `max` se rechaza. */
export const texto = (max: number) => z.string({ error: DATOS_INVALIDOS }).max(max, 'Uno de los textos enviados es demasiado largo.').nullish().transform((v) => v ?? '');

/** Casilla: solo `true` cuenta como marcada; si no viene, no lo está. */
export const marcada = z.unknown().optional().transform((v) => v === true);

/** Número de un registro; 0 si falta (el servicio responde «no encontrado»). */
export const idOpcional = z.coerce.number({ error: DATOS_INVALIDOS }).int(DATOS_INVALIDOS).min(0, DATOS_INVALIDOS).nullish().transform((v) => v ?? 0);

/** Imagen en base64 o vacío para quitarla; el formato y el peso los revisa lib/imagenes.ts. */
export const imagenSchema = z.object({ b64: z.string({ error: DATOS_INVALIDOS }).nullish() });
export const TOPE_IMAGEN = 15 * 1024 * 1024;

const suelto = z.union([z.string(), z.number()], { error: DATOS_INVALIDOS }).nullish();
/** Monto o porcentaje: la pantalla lo manda como número o como texto; vacío = 0. Algo que no es un número se rechaza en vez de guardarse como 0. */
export const numero = suelto.transform((v) => (v == null || v === '' ? 0 : Number(v))).refine((v) => Number.isFinite(v) && Math.abs(v) <= 1e12, 'Uno de los montos enviados no es un número válido.');

/** El mismo esquema, pero lo que no viene sigue sin venir: para servicios que solo cambian lo que les llega (`'campo' in i`). */
export const siViene = <E extends z.ZodType>(esquema: E) => z.unknown().transform((v, c): z.output<E> | undefined => {
  if (v === undefined) return undefined;
  const r = esquema.safeParse(v);
  if (r.success) return r.data;
  c.addIssue({ code: 'custom', message: r.error.issues[0]?.message ?? DATOS_INVALIDOS });
  return z.NEVER;
}).optional();

/** Como `numero`, pero vacío o sin venir queda sin valor: el servicio pone el suyo (por ejemplo, todo el saldo). */
export const numeroSiViene = z.unknown().transform((v): unknown => (v == null || v === '' ? undefined : v)).pipe(siViene(numero)).optional();

/** Un valor suelto sin convertir, como la celda de un Excel: el servicio dice qué fila está mal y sigue con las demás. */
export const celda = z.union([z.string().max(20_000, 'Uno de los textos enviados es demasiado largo.'), z.number(), z.boolean()], { error: DATOS_INVALIDOS }).nullish();

/** Sí o no que puede faltar (el servicio decide qué pasa si no viene). */
export const siNo = z.boolean({ error: DATOS_INVALIDOS }).nullish();

/** El esquema de cada acción de una ruta `[accion]`: una acción que no está aquí no existe. */
export function porAccion<M extends Record<string, z.ZodType>>(esquemas: M, accion: string, datos: unknown): Record<string, unknown> {
  const e = Object.hasOwn(esquemas, accion) ? esquemas[accion] : undefined;
  if (!e) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return exigirEsquema(e, datos) as Record<string, unknown>;
}
