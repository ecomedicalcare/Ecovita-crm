import { useId, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { MENSAJES_VALIDACION, validarEmail, validarTelefono } from '@ecovita/shared';
import { cn } from '@/lib/utils';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useIntentoFormulario } from './Formulario';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

/**
 * Campos de Ecognia (ui-2, una pieza por papel): `Campo` (texto), `CampoArea` (varias líneas) y `Seleccion` (lista), con
 * etiqueta, ayuda y error en una sola pieza (aria-invalid y aria-describedby solos). El aspecto: fondo de tarjeta, borde
 * que toma el acento al pasar y anillo de la paleta al enfocar. La etiqueta es opcional (dentro de un `ck-field`).
 *   - Campo con type="email" o name="email" (y "tel"/"telefono") revisa el formato al salir y se limpia al corregir.
 *   - Con `obligatorio`, al salir vacío dice «Este campo es obligatorio» (Formulario lo pide también al guardar).
 *   - CampoArea con maxLength muestra «N caracteres restantes» (en rojo cuando quedan menos de 50).
 * `className` va al contenedor; `claseEntrada`, al campo mismo.
 */
export interface Marco {
  etiqueta?: ReactNode;
  ayuda?: ReactNode;
  error?: string | null;
  obligatorio?: boolean;
  className?: string;
}

export const BORDE = 'hover:border-primary/40 dark:hover:border-primary-claro/40';

export function Envoltura({
  id,
  etiqueta,
  ayuda,
  error,
  obligatorio,
  className,
  children,
}: Marco & { id: string; children: ReactNode }) {
  return (
    <Field data-invalid={error ? true : undefined} className={cn('min-w-0 gap-1.5', className)}>
      {etiqueta && (
        <FieldLabel htmlFor={id} className="text-xs font-bold tracking-wide">
          {etiqueta}
          {obligatorio && <span className="text-destructive-texto">*</span>}
        </FieldLabel>
      )}
      {children}
      {ayuda && !error && <FieldDescription id={`${id}-ayuda`}>{ayuda}</FieldDescription>}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </Field>
  );
}

export const descrita = (id: string, m: Marco) => (m.error ? `${id}-error` : m.ayuda ? `${id}-ayuda` : undefined);

function validadorDe(type?: string, name?: string): [(v: string) => boolean, string] | null {
  if (type === 'email' || name === 'email') return [validarEmail, MENSAJES_VALIDACION.email];
  if (type === 'tel' || name === 'telefono') return [validarTelefono, MENSAJES_VALIDACION.telefono];
  return null;
}

/** Mensaje del campo: vacío y obligatorio, o con un formato que no cumple su regla; null si está bien. */
function revisar(v: string, obligatorio?: boolean, regla?: [(v: string) => boolean, string] | null) {
  if (!v.trim()) return obligatorio ? MENSAJES_VALIDACION.requerido : null;
  return regla && !regla[0](v) ? regla[1] : null;
}

/** Al salir: lo vacío solo se marca si ya se escribió en el campo o si su Formulario intentó guardar (no al solo pasar). */
function alSalir(
  el: HTMLInputElement | HTMLTextAreaElement,
  tocado: boolean,
  obligatorio?: boolean,
  regla?: [(v: string) => boolean, string] | null,
) {
  const forzar = tocado || el.form?.dataset.intento === '1';
  if (!el.value.trim() && !forzar) return null;
  return revisar(el.value, obligatorio, regla);
}

type PropsCampo = Marco & ComponentProps<'input'> & { claseEntrada?: string };

/** Campo de texto con etiqueta, ayuda y error; correo y teléfono se revisan solos al salir. */
export function Campo({
  etiqueta,
  ayuda,
  error,
  obligatorio,
  className,
  claseEntrada,
  id,
  onBlur,
  onChange,
  ...resto
}: PropsCampo) {
  const auto = useId();
  const i = id ?? auto;
  const [propio, setPropio] = useState<string | null>(null);
  const tocado = useRef(false);
  const regla = validadorDe(resto.type, resto.name);
  const m = { etiqueta, ayuda, error: error ?? propio, obligatorio };
  return (
    <Envoltura id={i} {...m} className={className}>
      <Input
        id={i}
        aria-invalid={m.error ? true : undefined}
        aria-describedby={descrita(i, m)}
        required={obligatorio}
        className={cn(BORDE, claseEntrada)}
        onBlur={(e) => {
          setPropio(alSalir(e.target, tocado.current, obligatorio, regla));
          onBlur?.(e);
        }}
        onChange={(e) => {
          tocado.current = true;
          if (propio && !revisar(e.target.value, obligatorio, regla)) setPropio(null);
          onChange?.(e);
        }}
        {...resto}
      />
    </Envoltura>
  );
}

type PropsArea = Marco &
  ComponentProps<'textarea'> & {
    claseEntrada?: string;
    /** `cerca`: el contador sale solo cuando quedan menos de 50 (formularios con muchas áreas). */
    contador?: 'siempre' | 'cerca';
  };

/** Área de texto con etiqueta, ayuda, error y, con maxLength, los caracteres que quedan. */
export function CampoArea({
  etiqueta,
  ayuda,
  error,
  obligatorio,
  className,
  claseEntrada,
  id,
  maxLength,
  contador = 'siempre',
  ...resto
}: PropsArea) {
  const auto = useId();
  const i = id ?? auto;
  const [largo, setLargo] = useState(String(resto.value ?? resto.defaultValue ?? '').length);
  const actual = resto.value !== undefined ? String(resto.value).length : largo;
  const quedan = maxLength ? maxLength - actual : null;
  const [propio, setPropio] = useState<string | null>(null);
  const tocado = useRef(false);
  const m = { etiqueta, ayuda, error: error ?? propio, obligatorio };
  return (
    <Envoltura id={i} {...m} className={className}>
      <Textarea
        id={i}
        aria-invalid={m.error ? true : undefined}
        aria-describedby={descrita(i, m)}
        required={obligatorio}
        maxLength={maxLength}
        className={cn('min-h-24', BORDE, claseEntrada)}
        {...resto}
        onBlur={(e) => {
          setPropio(alSalir(e.target, tocado.current, obligatorio));
          resto.onBlur?.(e);
        }}
        onChange={(e) => {
          setLargo(e.target.value.length);
          tocado.current = true;
          if (propio && !revisar(e.target.value, obligatorio)) setPropio(null);
          resto.onChange?.(e);
        }}
      />
      {quedan != null && (contador === 'siempre' || quedan < 50) && (
        <p className={cn('text-right text-xs', quedan < 50 ? 'text-destructive-texto' : 'text-muted-foreground')}>
          {quedan} caracteres restantes
        </p>
      )}
    </Envoltura>
  );
}

export interface OpcionSeleccion {
  valor: string;
  etiqueta: ReactNode;
  deshabilitada?: boolean;
  /** Título del grupo (las opciones seguidas con el mismo grupo van juntas bajo él). */
  grupo?: string;
}

/** Junta las opciones seguidas que comparten grupo, en el orden en que llegan. */
function enGrupos(opciones: OpcionSeleccion[]) {
  const r: { grupo?: string; items: OpcionSeleccion[] }[] = [];
  for (const o of opciones) {
    const u = r[r.length - 1];
    if (u && u.grupo === o.grupo) u.items.push(o);
    else r.push({ grupo: o.grupo, items: [o] });
  }
  return r;
}

const VACIO = '__vacio__';

/** Lista desplegable propia (Select de Radix, no la del navegador), con teclado, etiqueta, ayuda y error. */
export function Seleccion({
  etiqueta,
  ayuda,
  error,
  obligatorio,
  className,
  opciones,
  valor,
  onCambiar,
  placeholder = 'Elige una opción',
  deshabilitada,
  name,
  id,
  'aria-label': nombre,
  'aria-describedby': describe,
  'aria-invalid': invalida,
}: Marco & {
  /** Nombre del campo dentro de un Formulario (va en su FormData). */
  name?: string;
  /** Id del botón, cuando la etiqueta la pone otra pieza (CampoControl o Filtro lo pasan solos). */
  id?: string;
  'aria-describedby'?: string;
  /** Marca el error sin texto propio (el mensaje lo da el formulario). */
  'aria-invalid'?: boolean;
  /** Nombre para el lector de pantalla cuando no lleva etiqueta visible. */
  'aria-label'?: string;
  opciones: OpcionSeleccion[];
  valor?: string;
  onCambiar: (v: string) => void;
  placeholder?: string;
  deshabilitada?: boolean;
}) {
  const propio = useId();
  const i = id ?? propio;
  // Radix no admite una opción con valor vacío («Todos», «Sin cargo»…): se cambia por una marca solo por dentro
  // (si ninguna opción vale '', el valor vacío deja ver el texto de ayuda, como siempre)
  const hayVacia = opciones.some((o) => o.valor === '');
  const ent = (v?: string) => (v === '' && hayVacia ? VACIO : v);
  const sal = (v: string) => (v === VACIO ? '' : v);
  // Dentro de un Formulario que ya intentó guardar, la lista obligatoria vacía se marca como los demás campos
  const vacia = useIntentoFormulario() && obligatorio && !valor;
  const m = { etiqueta, ayuda, error: error ?? (vacia ? MENSAJES_VALIDACION.requerido : null), obligatorio };
  return (
    <Envoltura id={i} {...m} className={className}>
      <Select
        value={ent(valor)}
        onValueChange={(v) => onCambiar(sal(v))}
        disabled={deshabilitada}
        name={name}
        required={obligatorio}
      >
        <SelectTrigger
          id={i}
          aria-invalid={m.error || invalida ? true : undefined}
          aria-describedby={[descrita(i, m), describe].filter(Boolean).join(' ') || undefined}
          aria-label={nombre}
          className={cn('w-full min-w-0 pointer-coarse:min-h-12', BORDE)}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent className="rounded-lg">
          {enGrupos(opciones).map((g, n) => {
            const items = g.items.map((o) => (
              <SelectItem
                key={o.valor}
                value={ent(o.valor) as string}
                disabled={o.deshabilitada}
                className="rounded-md focus:bg-accent"
              >
                {o.etiqueta}
              </SelectItem>
            ));
            return g.grupo ? (
              <SelectGroup key={`${g.grupo}-${n}`}>
                <SelectLabel>{g.grupo}</SelectLabel>
                {items}
              </SelectGroup>
            ) : (
              items
            );
          })}
        </SelectContent>
      </Select>
    </Envoltura>
  );
}
