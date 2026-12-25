import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Icono } from '@/kit/Icono';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendario } from './Calendario';
import { BORDE, Envoltura, descrita, type Marco } from './Campos';
import { FOCO } from './tonos';

/**
 * Fecha y hora del kit (Carlos, 2-dic-2026): reemplazan los selectores del navegador, que en oscuro salían blancos, con
 * los íconos negros y la hora en 24 h. La fecha abre el calendario de shadcn en español; la hora se elige en 12 h
 * (hora, minutos y a. m./p. m.), con los horarios libres arriba cuando se dan. Valor como en el formulario:
 * `AAAA-MM-DD` y `HH:MM` (24 h por dentro).
 */
const DISPARADOR =
  'flex h-9 w-full min-w-0 pointer-coarse:min-h-12 cursor-pointer items-center justify-between gap-2 rounded-md border border-input bg-card font-medium px-3 text-left text-sm shadow-xs transition aria-invalid:border-destructive [&>svg]:size-4 [&>svg]:flex-none [&>svg]:text-muted-foreground';

/** Una fecha a medias o mal escrita cuenta como vacía: antes tumbaba la pantalla entera. */
const aFecha = (v: string) => {
  const d = v ? new Date(`${v}T12:00:00`) : undefined;
  return d && !Number.isNaN(d.getTime()) ? d : undefined;
};
const aTexto = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fechaLegible = (v: string) =>
  aFecha(v)
    ? new Intl.DateTimeFormat('es-DO', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(
        aFecha(v),
      )
    : '';
import { hora12 } from '@/lib/horas';
export { hora12 };

export function Fecha({
  etiqueta,
  ayuda,
  error,
  obligatorio,
  className,
  valor,
  onCambiar,
  placeholder = 'Elige la fecha',
  nacimiento,
  min,
  max,
  deshabilitado,
  'aria-label': nombre,
}: Marco & {
  /** Solo lectura: se ve la fecha, sin abrir el calendario. */
  deshabilitado?: boolean;
  /** Nombre para el lector de pantalla cuando no lleva etiqueta visible. */
  'aria-label'?: string;
  valor: string;
  onCambiar: (v: string) => void;
  placeholder?: string;
  nacimiento?: boolean;
  /** Primer y último día que se pueden elegir (AAAA-MM-DD). */
  min?: string;
  max?: string;
}) {
  const i = useId();
  const [abierto, setAbierto] = useState(false);
  const m = { etiqueta, ayuda, error, obligatorio };
  const hoy = new Date();
  const hasta = nacimiento ? hoy : aFecha(max ?? '');
  const desde = aFecha(min ?? '');
  const fuera = [hasta && { after: hasta }, desde && { before: desde }].filter((x) => !!x) as {
    after?: Date;
    before?: Date;
  }[];
  const poner = (v: string) => {
    onCambiar(v);
    setAbierto(false);
  };
  return (
    <Envoltura id={i} {...m} className={className}>
      <Popover open={abierto} onOpenChange={setAbierto}>
        <PopoverTrigger
          id={i}
          disabled={deshabilitado}
          aria-invalid={error ? true : undefined}
          aria-describedby={descrita(i, m)}
          aria-label={nombre && `${nombre}: ${valor ? fechaLegible(valor) : placeholder}`}
          className={cn(DISPARADOR, !deshabilitado && BORDE, FOCO, 'disabled:cursor-default')}
        >
          <span className={cn('truncate first-letter:uppercase', !fechaLegible(valor) && 'text-muted-foreground')}>
            {fechaLegible(valor) || placeholder}
          </span>
          <Icono n="calendar" />
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto rounded-2xl p-0">
          <Calendario
            valor={aFecha(valor)}
            onCambiar={(d) => d && poner(aTexto(d))}
            className="border-0 shadow-none"
            captionLayout={nacimiento ? 'dropdown' : 'label'}
            startMonth={nacimiento ? new Date(1920, 0) : undefined}
            endMonth={nacimiento ? hoy : undefined}
            disabled={fuera.length ? (fuera as never) : undefined}
          />
          <div className="flex justify-between border-t border-border px-3 py-2 empty:hidden">
            {!obligatorio && <BotonTexto onClick={() => poner('')}>Borrar</BotonTexto>}
            {!nacimiento && (!max || aTexto(hoy) <= max) && (!min || aTexto(hoy) >= min) && (
              <BotonTexto onClick={() => poner(aTexto(hoy))}>Hoy</BotonTexto>
            )}
          </div>
        </PopoverContent>
      </Popover>
    </Envoltura>
  );
}

function BotonTexto({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'cursor-pointer rounded-md px-2 py-1 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground',
        FOCO,
      )}
    >
      {children}
    </button>
  );
}

const HORAS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

export function Hora({
  etiqueta,
  ayuda,
  error,
  obligatorio,
  className,
  valor,
  onCambiar,
  paso = 5,
  libres,
  placeholder = 'Elige la hora',
  deshabilitado,
}: Marco & {
  deshabilitado?: boolean;
  valor: string;
  onCambiar: (v: string) => void;
  /** Minutos entre opciones (el intervalo de la agenda). */
  paso?: number;
  /** Horarios libres del día (HH:MM): salen arriba para elegir con un toque. */
  libres?: string[];
  placeholder?: string;
}) {
  const i = useId();
  const [abierto, setAbierto] = useState(false);
  const m = { etiqueta, ayuda, error, obligatorio };
  const [h = 8, mi = 0] = valor ? valor.split(':').map(Number) : [];
  const pm = h >= 12;
  const poner = (h24: number, min: number) =>
    onCambiar(`${String(h24).padStart(2, '0')}:${String(min).padStart(2, '0')}`);
  const minutos = Array.from({ length: 60 / paso }, (_, k) => k * paso);
  return (
    <Envoltura id={i} {...m} className={className}>
      <Popover open={abierto} onOpenChange={setAbierto}>
        <PopoverTrigger
          id={i}
          aria-invalid={error ? true : undefined}
          aria-describedby={descrita(i, m)}
          disabled={deshabilitado}
          className={cn(DISPARADOR, BORDE, FOCO, 'disabled:cursor-not-allowed disabled:opacity-50')}
        >
          <span className={cn('truncate tabular-nums', !valor && 'text-muted-foreground')}>
            {valor ? hora12(valor) : placeholder}
          </span>
          <Icono n="clock" />
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto rounded-2xl p-3">
          {libres && libres.length > 0 && (
            <div className="mb-3 flex max-w-72 flex-col gap-2 border-b border-border pb-3">
              <span className="text-xs font-semibold text-muted-foreground">Horarios libres</span>
              <div className="grid grid-cols-3 gap-1.5">
                {libres.map((l) => (
                  <Celda
                    key={l}
                    elegida={l === valor}
                    onClick={() => {
                      onCambiar(l);
                      setAbierto(false);
                    }}
                  >
                    {hora12(l)}
                  </Celda>
                ))}
              </div>
            </div>
          )}
          <div className="flex gap-2">
            <Columna titulo="Hora">
              {HORAS.map((x) => (
                <Celda
                  key={x}
                  elegida={!!valor && h % 12 === x % 12}
                  onClick={() => poner((x % 12) + (pm ? 12 : 0), mi)}
                >
                  {x}
                </Celda>
              ))}
            </Columna>
            <Columna titulo="Min">
              {minutos.map((x) => (
                <Celda key={x} elegida={!!valor && mi === x} onClick={() => poner(h, x)}>
                  {String(x).padStart(2, '0')}
                </Celda>
              ))}
            </Columna>
            <Columna titulo="">
              {(['a. m.', 'p. m.'] as const).map((x, k) => (
                <Celda key={x} elegida={!!valor && pm === !!k} onClick={() => poner((h % 12) + (k ? 12 : 0), mi)}>
                  {x}
                </Celda>
              ))}
            </Columna>
          </div>
        </PopoverContent>
      </Popover>
    </Envoltura>
  );
}

function Columna({ titulo, children }: { titulo: string; children: ReactNode }) {
  const lista = useRef<HTMLDivElement>(null);
  // La opción elegida queda a la vista al abrir
  // Llaves: scrollIntoView ya devuelve una promesa en Chrome y React la tomaría como limpieza
  useEffect(() => {
    lista.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'center' });
  }, []);
  return (
    <div className="flex flex-col gap-1">
      <span className="h-4 text-center text-2xs font-semibold text-muted-foreground uppercase">{titulo}</span>
      <div ref={lista} className="scroll-oculto flex max-h-56 flex-col gap-1 overflow-y-auto pr-0.5">
        {children}
      </div>
    </div>
  );
}

function Celda({ elegida, onClick, children }: { elegida: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={elegida}
      onClick={onClick}
      className={cn(
        'min-w-12 cursor-pointer rounded-md px-2.5 py-1.5 text-center text-sm whitespace-nowrap tabular-nums transition-colors',
        elegida ? 'bg-degradado font-semibold text-primary-foreground shadow-boton' : 'text-foreground hover:bg-muted',
        FOCO,
      )}
    >
      {children}
    </button>
  );
}
