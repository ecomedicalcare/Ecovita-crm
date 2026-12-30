import { t } from './idioma';
import { useRef } from 'react';
import { Icono } from '@/kit';
import { Button } from '@/components/ui/button';
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { AccionPrincipal } from './Accion';
import { DetalleCita } from './ResumenReserva';
import type { Reserva } from './useReserva';

/**
 * res-5 (C1, Carlos 14-dic-2026): en el celular «Su cita» ya no se repite debajo del contenido; la barra fija de abajo
 * lleva la línea del resumen y, al tocarla, abre esta hoja con el detalle y la misma acción principal.
 */
export function HojaCita({ r, abierta, cambiar }: { r: Reserva; abierta: boolean; cambiar: (v: boolean) => void }) {
  // BTN-1 (res-7): si se cierra por la acción principal, el foco lo decide ella (primer error o el título del paso)
  const porAccion = useRef(false);
  return (
    <Sheet open={abierta} onOpenChange={cambiar}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="grid gap-6 rounded-t-xl p-4 pb-zona-segura lg:hidden"
        // Al cerrar, el foco vuelve a la línea «Ver» de la barra de abajo (la hoja se abre sin disparador de Radix)
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          const q = (sel: string) => document.querySelector<HTMLElement>(sel);
          if (!porAccion.current) return q('[data-ver-resumen]')?.focus();
          // La hoja atrapa el foco mientras se cierra: al terminar, va al primer campo con error o al título del paso
          porAccion.current = false;
          (
            q(':is(input,textarea)[aria-invalid="true"]') ??
            q('[aria-invalid="true"] :is(button,[role=combobox])') ??
            q('h1[tabindex]')
          )?.focus();
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <SheetTitle>{t('Su cita')}</SheetTitle>
          <SheetDescription className="sr-only">Lo que eligió hasta ahora.</SheetDescription>
          {/* Cierre propio de 48 px (la X de la hoja compartida mide 16): objetivo táctil de una página pública */}
          <SheetClose asChild>
            <Button variant="ghost" size="icon" className="size-12" aria-label={t('Cerrar')}>
              <Icono n="x" />
            </Button>
          </SheetClose>
        </div>
        <DetalleCita r={r} />
        <div className="grid gap-2 pb-4" onClickCapture={() => ((porAccion.current = true), cambiar(false))}>
          <AccionPrincipal r={r} className="h-14" enBoton />
        </div>
      </SheetContent>
    </Sheet>
  );
}
