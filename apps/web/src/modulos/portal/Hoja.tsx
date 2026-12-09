import type { ReactNode } from 'react';
import { MARCA } from '@/marco/marca';
import { useHojaAcceso } from '@/marco/hojaPublica';
import { cn } from '@/lib/utils';

/**
 * Hoja del portal de la empresa (empresas-7): fuera del marco del CRM, con el fondo Ecognia de las páginas públicas
 * (sin Personalizar: no hay usuario del CRM). Angosta para entrar; ancha para el portal.
 */
export const VIDRIO_PORTAL = 'rounded-3xl border border-border/80 bg-card/90 shadow-lg backdrop-blur-xl';

export function HojaPortal({ titulo, ancha = false, children }: { titulo: string; ancha?: boolean; children: ReactNode }) {
  useHojaAcceso(titulo);
  return (
    <div className="grid min-h-dvh justify-items-center p-3 text-foreground sm:p-6">
      <main className={cn('relative z-10 flex w-full min-w-0 flex-col gap-4', ancha ? 'max-w-6xl' : 'max-w-lg')}>
        {children}
        <footer className="mt-auto flex flex-wrap items-center justify-center gap-1.5 pb-2 text-center text-xs text-muted-foreground">
          <img src={MARCA.letra} alt="" className="h-3.5 w-auto dark:hidden" />
          <img src={MARCA.letraOscuro} alt="" className="hidden h-3.5 w-auto dark:block" />
          Portal de empresas · con tecnología de <b className="text-foreground">{MARCA.nombre}</b>
        </footer>
      </main>
    </div>
  );
}
