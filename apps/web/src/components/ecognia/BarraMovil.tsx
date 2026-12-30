import { useEffect, type ReactNode } from 'react';
import { Icono } from '@/kit/Icono';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

/**
 * Piezas de pantalla tipo app en el celular (ui-4 D6, Carlos 11-dic-2026; nacieron en res-3 para Reservar).
 * BarraMovil: barra fija arriba con «Atrás», el título y una línea de apoyo; solo en el celular.
 * BotonFijo: la acción principal fija abajo, con un mini resumen encima y la zona segura del teléfono. Mientras está
 * montado, la página reserva su alto con scroll-padding: el campo que recibe el foco no queda tapado por el botón.
 */
export function BarraMovil({
  titulo,
  subtitulo,
  atras,
  logo,
  className,
}: {
  titulo: ReactNode;
  subtitulo?: ReactNode;
  /** res-5 (C2): el logo pequeño de quien publica la página (la clínica), antes del título. */
  logo?: ReactNode;
  /** Sin `atras` (o con `oculto`) el botón guarda su lugar sin verse, para que el título no salte. */
  atras?: { onClick: () => void; disabled?: boolean; oculto?: boolean };
  className?: string;
}) {
  return (
    <div
      className={cn(
        'sticky top-0 z-20 flex items-center gap-2 border-b border-border bg-background/90 px-4 py-2 backdrop-blur-md md:hidden',
        className,
      )}
    >
      <Button
        variant="ghost"
        size="icon"
        className={cn('size-12 flex-none', (!atras || atras.oculto) && 'invisible')}
        aria-label="Atrás"
        disabled={!atras || atras.oculto || atras.disabled}
        onClick={atras?.onClick}
      >
        <Icono n="arrow-left" />
      </Button>
      {logo}
      <div className="grid min-w-0">
        <b className="line-clamp-2 break-words">{titulo}</b>
        {subtitulo && <span className="truncate text-xs text-muted-foreground">{subtitulo}</span>}
      </div>
    </div>
  );
}

/** Clase que reserva el alto del botón fijo (más la zona segura) al hacer scroll hacia un campo; va en <html> mientras
 * haya algún botón fijo montado (cuenta cuántos). */
const RESERVA = 'max-lg:scroll-pb-40';
let montados = 0;

export function BotonFijo({
  resumen,
  atras,
  verResumen,
  ver = 'Ver',
  children,
}: {
  /** Lo elegido hasta ahora, en una línea: [texto, cifra]. */
  resumen?: [string, string?];
  /** res-5 (C1): al tocar la línea del resumen se abre el detalle (una hoja); la línea dice «Ver». */
  verResumen?: () => void;
  /** La palabra «Ver» en otro idioma (la reserva en inglés). */
  ver?: string;
  /** «Atrás» al lado de la acción, solo en tablet (en el celular está en la BarraMovil). */
  atras?: { onClick: () => void; disabled?: boolean };
  children: ReactNode;
}) {
  useEffect(() => {
    const html = document.documentElement;
    if (montados++ === 0) html.classList.add(RESERVA);
    return () => {
      if (--montados === 0) html.classList.remove(RESERVA);
    };
  }, []);
  const [izq, der] = resumen ?? [];
  return (
    <>
      {/* Hueco al final de la página: lo último no queda debajo del botón */}
      <div aria-hidden className="box-content h-32 pb-zona-segura lg:hidden" />
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/95 pb-zona-segura backdrop-blur-md lg:hidden">
        <div className="grid gap-2 p-4">
          {izq && !verResumen && (
            <p className="m-0 flex min-w-0 justify-between gap-2 text-sm text-muted-foreground">
              <span className="truncate first-letter:uppercase">{izq}</span>
              {der && <b className="flex-none text-foreground tabular-nums">{der}</b>}
            </p>
          )}
          {izq && verResumen && (
            <button
              type="button"
              onClick={verResumen}
              aria-haspopup="dialog"
              data-ver-resumen
              className="-mx-2 flex min-h-10 min-w-0 cursor-pointer items-center gap-2 rounded-md px-2 text-left text-sm text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:min-h-12"
            >
              <span className="truncate font-semibold text-foreground first-letter:uppercase">{izq}</span>
              {der && <span className="flex-none tabular-nums">· {der}</span>}
              <span className="ml-auto inline-flex flex-none items-center gap-1 font-semibold text-primary dark:text-primary-claro">
                {ver} <Icono n="chevron-up" className="size-4" />
              </span>
            </button>
          )}
          <div className="flex gap-2">
            {atras && (
              <Button
                variant="ghost"
                size="lg"
                className="h-12 max-md:hidden"
                onClick={atras.onClick}
                disabled={atras.disabled}
              >
                <Icono n="arrow-left" /> Atrás
              </Button>
            )}
            {children}
          </div>
        </div>
      </div>
    </>
  );
}
