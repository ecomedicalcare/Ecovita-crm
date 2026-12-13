import type { CSSProperties, ReactNode } from 'react';
import { PAPELES_LOGO, logoEnPapel, type PapelLogo } from '@ecovita/shared';
import { cn } from '@/lib/utils';

/**
 * Vista previa de «Identidad en documentos» (logo-2, propuesta-logo-clinica §2.2.6): la receta en carta, el ticket de
 * 80 mm, el correo y la reserva en el celular, con los tres logos de la clínica a la medida y en la posición del papel.
 * Es aproximada: cada impreso acomoda su contenido, pero el logo sale con el mismo ancho, alto y alineación.
 */
export type AlinearLogo = 'izquierda' | 'centro' | 'derecha';
export interface DatosVistaLogo {
  principal: string | null;
  oscuro: string | null;
  icono: string | null;
  nombre: string;
  detalle: string;
  anchoMm: number;
  altoMm: number;
  alinear: AlinearLogo;
  mostrar: boolean;
}

const JUSTIFICAR: Record<AlinearLogo, string> = {
  izquierda: 'justify-start text-left',
  centro: 'justify-center text-center',
  derecha: 'justify-end text-right',
};

/** Ancho y alto máximo del logo en % del ancho del papel (cqw), ya con el tope de ese papel. */
function medida(papel: PapelLogo, d: DatosVistaLogo): CSSProperties {
  const ancho = PAPELES_LOGO[papel][1],
    m = logoEnPapel(papel, d.anchoMm, d.altoMm);
  return {
    ['--lw' as string]: ((m.ancho / ancho) * 100).toFixed(2),
    ['--lh' as string]: m.alto ? ((m.alto / ancho) * 100).toFixed(2) : '100',
  };
}

const inicial = (n: string) => (n.trim()[0] ?? 'C').toUpperCase();

/** Logo del papel: el principal a su medida o, sin logo, la inicial de la clínica. */
function LogoPapel({ papel, d }: { papel: PapelLogo; d: DatosVistaLogo }) {
  if (!d.principal)
    return (
      <span className="grid size-8 place-items-center rounded-full bg-current/15 text-sm font-semibold">
        {inicial(d.nombre)}
      </span>
    );
  return <img src={d.principal} alt="" className="logo-papel" style={medida(papel, d)} />;
}

/** Ícono cuadrado; si falta, el principal acomodado dentro del cuadro (L2 = A). */
function Cuadro({ d, oscuro, className }: { d: DatosVistaLogo; oscuro?: boolean; className?: string }) {
  const src = d.icono ?? (oscuro ? (d.oscuro ?? d.principal) : d.principal);
  return (
    <span
      className={cn(
        'grid shrink-0 place-items-center overflow-hidden rounded-lg',
        !src && 'bg-muted font-semibold',
        oscuro && !d.icono && !d.oscuro && d.principal && 'p-1 placa-clara',
        className,
      )}
    >
      {src ? <img src={src} alt="" className="size-full object-contain" /> : inicial(d.nombre)}
    </span>
  );
}

/** Rayas de texto de relleno. */
const Lineas = ({ n, corta }: { n: number; corta?: boolean }) => (
  <div className="grid gap-1">
    {Array.from({ length: n }, (_, i) => (
      <i
        key={i}
        aria-hidden="true"
        className={cn('block h-1 rounded-full bg-current/15', corta && i === n - 1 && 'w-2/3')}
      />
    ))}
  </div>
);

function Miniatura({ titulo, nota, children }: { titulo: string; nota: string; children: ReactNode }) {
  return (
    <figure className="m-0 grid content-start gap-2">
      <div className="grid place-items-center rounded-lg bg-muted p-4">{children}</div>
      <figcaption className="grid gap-1 text-sm">
        <b className="font-semibold">{titulo}</b>
        <span className="text-muted-foreground">{nota}</span>
      </figcaption>
    </figure>
  );
}

const mm = (papel: PapelLogo, d: DatosVistaLogo) => {
  const m = logoEnPapel(papel, d.anchoMm, d.altoMm),
    tope = PAPELES_LOGO[papel][2];
  return `Logo de ${m.ancho} mm${m.alto ? ` × ${m.alto} mm` : ''}${d.anchoMm > tope ? ` (tope del papel: ${tope} mm)` : ''}`;
};

export function VistaLogo({ d }: { d: DatosVistaLogo }) {
  const just = JUSTIFICAR[d.alinear];
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4" aria-label="Vista previa de los logos">
      <Miniatura titulo="Receta · carta" nota={d.mostrar ? mm('carta', d) : 'Sin logo en los PDF'}>
        <div className="@container grid aspecto-carta w-full max-w-60 content-start gap-2 rounded-sm p-2 papel-hoja">
          <div className={cn('flex items-center gap-2 border-b border-current/15 pb-2', just)}>
            {d.mostrar && <LogoPapel papel="carta" d={d} />}
            {d.alinear !== 'centro' && (
              <div className="min-w-0 text-xs leading-tight">
                <b className="block truncate">{d.nombre}</b>
                <span className="block truncate opacity-70">{d.detalle}</span>
              </div>
            )}
          </div>
          {d.alinear === 'centro' && (
            <div className="text-center text-xs leading-tight">
              <b className="block truncate">{d.nombre}</b>
              <span className="block truncate opacity-70">{d.detalle}</span>
            </div>
          )}
          <b className="text-center text-xs">RECETA</b>
          <Lineas n={5} corta />
        </div>
      </Miniatura>
      <Miniatura titulo="Ticket · 80 mm" nota={d.mostrar ? mm('t80', d) : 'Sin logo en los tickets'}>
        <div className="@container grid aspecto-ticket w-full max-w-36 content-start gap-2 rounded-sm p-2 papel-hoja">
          {d.mostrar && (
            <div className={cn('flex', just)}>
              <LogoPapel papel="t80" d={d} />
            </div>
          )}
          <div className="text-center text-xs leading-tight">
            <b className="block truncate">{d.nombre}</b>
            <span className="block truncate opacity-70">{d.detalle}</span>
          </div>
          <b className="text-center text-2xl">T-07</b>
          <Lineas n={3} corta />
        </div>
      </Miniatura>
      <Miniatura
        titulo="Correo"
        nota={d.icono ? 'Cabecera con el ícono cuadrado' : 'Sin ícono: el logo principal en el cuadro'}
      >
        <div className="grid w-full max-w-56 overflow-hidden rounded-md border border-border bg-card text-xs">
          <div className="flex items-center gap-2 border-b border-border p-2">
            <Cuadro d={d} className="size-8" />
            <b className="min-w-0 truncate">{d.nombre}</b>
          </div>
          <div className="grid gap-2 p-2">
            <b>Recordatorio de su cita</b>
            <Lineas n={4} corta />
          </div>
        </div>
      </Miniatura>
      <Miniatura titulo="Reserva · celular" nota="En modo oscuro usa el logo para fondos oscuros">
        <div className="grid aspecto-celular w-full max-w-36 content-start gap-2 overflow-hidden rounded-xl border-4 border-foreground/60 bg-card p-2 text-xs">
          <div className="flex items-center gap-2 rounded-md border border-border p-2">
            <Cuadro d={d} className="size-8 dark:hidden" />
            <Cuadro d={d} oscuro className="hidden size-8 dark:grid" />
            <b className="min-w-0 truncate">{d.nombre}</b>
          </div>
          <b>Reserva tu cita</b>
          <Lineas n={3} corta />
          <span className="h-6 rounded-md bg-primary" />
        </div>
      </Miniatura>
    </div>
  );
}
