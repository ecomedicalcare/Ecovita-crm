/**
 * Clases de Seguros (ARS) · Parte B M1 (26-dic-2026): reemplazan seguros.css (prefijo sg-). Listas de lotes, relación por
 * paciente, pago y antigüedad con el mismo renglón suave; el tinte sigue al acento de Personalizar, en claro y oscuro.
 */
/** Lista de renglones (lotes, relación de pacientes, pago). */
export const RENGLONES = 'm-0 grid list-none gap-2 p-0';
/** Un renglón: texto que crece, monto y acciones que pasan abajo si no caben. */
export const RENGLON = 'flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-primary/6 px-3 py-2';
/** Bloque de texto del renglón: nombre arriba y detalle abajo, sin salirse. */
export const TEXTO = 'grid min-w-0 flex-1 basis-48 [&>b]:text-sm [&>b]:text-foreground [&>b]:wrap-anywhere [&>small]:text-xs [&>small]:text-muted-foreground [&>small]:wrap-anywhere';
/** Monto alineado por cifras. */
export const MONTO = 'tabular-nums';
/** Nota pequeña en gris. */
export const NOTA = 'm-0 text-sm text-muted-foreground';
