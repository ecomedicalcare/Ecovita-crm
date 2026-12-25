import { forwardRef, useRef, useState, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import { Icono } from '@/kit';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
import { Aviso } from './Bloques';

/**
 * Piezas de las pantallas de acceso (login, recuperar, 2FA, elegir empresa), ronda id-5 de la identidad Ecognia: los
 * campos del kit con ícono, el botón principal con sus estados y el aviso. Mismo aspecto que el resto del CRM, con la
 * paleta Ecognia (docs/marca-ecognia.md §7b).
 */

/* ── Campo con etiqueta arriba, ícono y, si es contraseña, mostrar / ocultar ── */
interface PropsCampo extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  icono: string;
  etiqueta: string;
  ojo?: boolean;
  error?: boolean;
  ok?: boolean;
  className?: string;
}

export const CampoAcceso = forwardRef<HTMLInputElement, PropsCampo>(function CampoAcceso(
  { id, icono, etiqueta, ojo, error, ok, className, type, ...input },
  ref,
) {
  const [ver, setVer] = useState(false);
  const interno = useRef<HTMLInputElement | null>(null);
  return (
    <Field data-invalid={error ? true : undefined} className={cn('min-w-0 gap-1.5', className)}>
      <FieldLabel htmlFor={id} className="text-xs font-bold tracking-wide">
        {etiqueta}
      </FieldLabel>
      <InputGroup
        className={cn(
          'h-12 rounded-lg bg-card hover:border-primary/40 dark:hover:border-primary-claro/40',
          ok && !error && 'border-ok/60',
        )}
      >
        <InputGroupAddon>
          <Icono n={icono} className="size-4" />
        </InputGroupAddon>
        <InputGroupInput
          {...input}
          id={id}
          type={ojo && ver ? 'text' : type}
          aria-invalid={error ? true : undefined}
          className="h-full text-base font-medium"
          ref={(el) => {
            interno.current = el;
            if (typeof ref === 'function') ref(el);
            else if (ref) ref.current = el;
          }}
        />
        {ojo && (
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              size="icon-sm"
              className="size-10 rounded-md"
              aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              onClick={() => {
                setVer((v) => !v);
                interno.current?.focus({ preventScroll: true });
              }}
            >
              <Icono n={ver ? 'eye-off' : 'eye'} className="size-4" />
            </InputGroupButton>
          </InputGroupAddon>
        )}
      </InputGroup>
    </Field>
  );
});

/* ── Aviso de la tarjeta: tiembla si es un error avisado por la pantalla ── */
export type TipoAviso = 'ok' | 'warn' | 'err';
export interface AvisoAccesoDatos {
  tipo: TipoAviso;
  msg: string;
  n: number;
  /** Los errores avisados por la pantalla tiemblan; los que llegan con la página (por la URL), no. */
  sacude?: boolean;
}
const TONO = { ok: 'ok', warn: 'aviso', err: 'peligro' } as const;

export function AvisoAcceso({ aviso }: { aviso: AvisoAccesoDatos | null }) {
  return (
    <div id="auAlert" aria-live="assertive" hidden={!aviso}>
      {aviso && (
        <Aviso
          key={aviso.sacude ? aviso.n : 'a'}
          tono={TONO[aviso.tipo]}
          className={cn('animable:animate-entra', aviso.sacude && 'animable:animate-tiembla')}
        >
          {aviso.msg}
        </Aviso>
      )}
    </div>
  );
}

/* ── Botón principal: texto que sube, barra mientras entra, palomita si entra y rojo breve si falla ── */
export type EstadoBoton = 'is-loading' | 'is-ok' | 'is-err' | null;
export interface DatosBoton {
  e: EstadoBoton;
  texto: string;
  n: number;
}
const ESTADO = { 'is-loading': 'cargando', 'is-ok': 'ok', 'is-err': 'error' } as const;

export function BotonAcceso({
  estado,
  icono,
  id,
  className,
}: {
  estado: DatosBoton;
  icono: string;
  id?: string;
  className?: string;
}) {
  const ic = estado.e === 'is-ok' ? 'check' : icono;
  return (
    <Button
      type="submit"
      id={id}
      data-estado={estado.e ? ESTADO[estado.e] : undefined}
      aria-busy={estado.e === 'is-loading' || undefined}
      className={cn(
        'relative h-12 w-full overflow-hidden rounded-lg text-base font-bold',
        'data-[estado=cargando]:pointer-events-none',
        'data-[estado=error]:bg-destructive data-[estado=error]:bg-none data-[estado=error]:text-destructive-foreground animable:data-[estado=error]:animate-tiembla',
        className,
      )}
    >
      <span key={estado.n} className={cn(estado.n > 0 && 'animable:animate-sube')}>
        {estado.texto}
      </span>
      {estado.e !== 'is-err' && <Icono n={ic} className="size-5" />}
      {estado.e === 'is-loading' && (
        <span
          aria-hidden="true"
          className="absolute inset-x-4 bottom-2 h-0.5 origin-left rounded-full bg-white/70 animable:animate-carga"
        />
      )}
    </Button>
  );
}
