/**
 * ¿El error es porque el campo no llegó? Zod 4 ya no lo dice en el error (Zod 3 traía `received`), así que se mira el dato
 * que se validó, siguiendo la ruta del error.
 */
export function noLlego(e: { code?: string; path: readonly PropertyKey[] } | undefined, datos: unknown): boolean {
  if (e?.code !== 'invalid_type') return false;
  let v: unknown = datos;
  for (const k of e.path) v = (v as Record<PropertyKey, unknown> | null | undefined)?.[k];
  return v === undefined;
}
