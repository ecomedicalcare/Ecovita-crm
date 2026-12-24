import { cloneElement, isValidElement, useId, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Icono } from './Icono';

/**
 * Piezas de formulario del kit (nom-2, D7 aprobado por Carlos el 13-dic-2026). Antes cada módulo tenía la suya.
 * - K1 `CampoControl`: etiqueta visible enlazada con `htmlFor` a cualquier control (input, select, textarea).
 * - K2 `ZonaArchivo`: elegir archivo con el mouse, el teclado (Tab y Enter) o el dedo; nunca un botón falso.
 * - K3 `TITULO_SECCION`: el título pequeño de un bloque (mayúsculas, apagado, con su ícono).
 * - K4 `Filtro`: un filtro de lista con su etiqueta visible encima (no solo el texto de la opción elegida).
 */
export const TITULO_SECCION = 'm-0 flex items-center gap-2 text-xs font-extrabold tracking-wider text-muted-foreground uppercase [&>svg]:size-4';

/**
 * K1. El control recibe el id; `ancho` ocupa las dos columnas de la rejilla de campos. Con `error` (M3, de `useErrores`)
 * el mensaje sale debajo, el control queda con aria-invalid y aria-describedby, y `onSalir` revisa el campo al salir de
 * él (y al escribir, mientras tiene error).
 */
export function CampoControl({ etiqueta, children, ancho, ayuda, error, onSalir, onCambio }: {
  etiqueta: ReactNode; children: ReactNode; ancho?: boolean; ayuda?: ReactNode; error?: string | null; onSalir?: () => void; onCambio?: () => void;
}) {
  const id = useId();
  const ayudaId = ayuda && !error ? `${id}-ayuda` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const control = isValidElement<{ id?: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }>(children)
    ? cloneElement(children, { id: children.props.id ?? id, 'aria-describedby': errorId ?? ayudaId, ...(error ? { 'aria-invalid': true } : {}) })
    : children;
  const para = isValidElement<{ id?: string }>(children) ? (children.props.id ?? id) : id;
  return (
    <div className={cn('ck-field', ancho && 'sm:col-span-2')} data-invalid={error ? true : undefined}
      onBlur={onSalir} onInput={error ? onCambio ?? onSalir : undefined}>
      <label className="ck-label" htmlFor={para}>{etiqueta}</label>
      {control}
      {ayudaId && <small id={ayudaId} className="text-xs text-muted-foreground">{ayuda}</small>}
      {errorId && <small id={errorId} className="text-xs font-medium text-destructive-texto">{error}</small>}
    </div>
  );
}

/** K4. Filtro con etiqueta visible; en el celular ocupa el ancho completo. */
export function Filtro({ etiqueta, children, clase }: { etiqueta: string; children: ReactNode; clase?: string }) {
  const id = useId();
  const control = isValidElement<{ id?: string }>(children) ? cloneElement(children, { id }) : children;
  return (
    <div className={cn('flex min-w-0 flex-col gap-2 max-sm:w-full', clase)}>
      <label className="text-xs font-semibold text-muted-foreground" htmlFor={id}>{etiqueta}</label>
      {control}
    </div>
  );
}

/**
 * K2. Zona para elegir archivo: el input real queda dentro (oculto a la vista, no al teclado), así Tab llega a él, Enter
 * o Espacio abren el selector y en táctil basta con tocar la zona. El anillo de foco se ve en la zona completa.
 */
export function ZonaArchivo({ texto, elegido, icono = 'paperclip', accept, onArchivo, deshabilitada, clase }: {
  texto: string; elegido?: ReactNode; icono?: string; accept?: string; onArchivo: (f: File) => void; deshabilitada?: boolean; clase?: string;
}) {
  return (
    <label className={cn('flex min-h-12 min-w-0 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border px-4 py-2',
      'hover:border-marca focus-within:ring-3 focus-within:ring-ring/50', deshabilitada && 'pointer-events-none opacity-60', clase)}>
      <Icono n={icono} />
      <span className="min-w-0 flex-1 text-sm break-words">{elegido ? <b>{elegido}</b> : texto}</span>
      <input type="file" accept={accept} className="sr-only" disabled={deshabilitada} aria-label={texto}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) onArchivo(f); e.target.value = ''; }} />
    </label>
  );
}
