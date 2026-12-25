import { BarraFija, Boton, useMedia } from '@/kit';
import { PUNTO, type Tono } from '@/components/ecognia/tonos';
import { cn } from '@/lib/utils';
import type { EstadoGuardado } from './useGuardado';

/** Barra fija de la nota: si lo escrito ya está guardado y las acciones. En el celular, una sola fila; si falla el guardado, se lee arriba de los botones. */
const TONO: Record<EstadoGuardado, Tono> = { nueva: 'neutro', guardado: 'ok', sucio: 'aviso', guardando: 'info', error: 'peligro' };
const CORTO = 'max-lg:flex-auto max-lg:px-2 xxs:px-1 xxs:text-xs', TECLA = 'rounded-sm border border-border px-1 font-sans text-xs';

export function Barra({ estado, nueva, hora, guardando, firmando, guardar, firmar, cancelar }: { estado: EstadoGuardado; nueva: boolean; hora: string; guardando: boolean; firmando: boolean; guardar: () => void; firmar: () => void; cancelar: () => void }) {
  const cel = useMedia('(width < 64rem)');
  const texto = estado === 'guardando' ? 'Guardando…' : estado === 'error' ? 'No se pudo guardar' : nueva ? 'Nota nueva sin guardar' : estado === 'sucio' ? 'Cambios sin guardar' : `Borrador guardado${hora ? ` a las ${hora}` : ''}`;
  return (
    <BarraFija etiqueta="Acciones de la nota" clase={cn('max-lg:gap-2', estado !== 'error' && 'max-lg:flex-nowrap')}>
      <div className={cn('inline-flex min-w-0 items-center gap-2 text-sm font-semibold text-muted-foreground', estado === 'error' ? 'max-lg:basis-full max-lg:justify-center' : 'max-lg:flex-none xxs:hidden')} aria-live="polite">
        <span className={cn('size-2 flex-none rounded-full', PUNTO[TONO[estado]])} aria-hidden="true" /><span className={cn(estado !== 'error' && 'max-sm:sr-only')}>{texto}</span>
        <span className="font-normal max-lg:hidden"><kbd className={TECLA}>Ctrl</kbd>+<kbd className={TECLA}>S</kbd> guarda el borrador</span></div>
      <div className="flex min-w-0 items-center gap-2 max-lg:flex-1">
        <Boton variante="ghost" className={CORTO} onClick={cancelar}>Cancelar</Boton>
        <Boton variante="soft" icono={cel ? undefined : 'save'} className={CORTO} ocupado={guardando} onClick={guardar}>{cel ? 'Guardar' : 'Guardar borrador'}</Boton>
        <Boton variante="primary" icono={cel ? undefined : 'signature'} className={CORTO} ocupado={firmando} aria-label="Firmar la nota" onClick={firmar}>{cel ? 'Firmar' : 'Firmar la nota'}</Boton>
      </div>
    </BarraFija>
  );
}
