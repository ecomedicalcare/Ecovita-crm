import type { ReactNode } from 'react';
import { BotonIcono, Icono, Tarjeta, toast } from '@/kit';
import { Casilla } from '@/components/ecognia/Chips';
import { cn } from '@/lib/utils';

/** pacs-d4 · piezas de la guía del puente: un paso numerado con su «Listo», un comando para copiar y las listas. */
export const LISTA = 'm-0 grid gap-2 pl-6 text-sm list-decimal marker:font-semibold marker:text-muted-foreground';
export const VINETAS = 'm-0 grid gap-2 pl-6 text-sm list-disc marker:text-muted-foreground';
export const NOTA = 'm-0 text-sm text-muted-foreground';

export function Comando({ texto }: { texto: string }) {
  const copiar = async () => {
    try { await navigator.clipboard.writeText(texto); toast('ok', 'Copiado. Pégalo con clic derecho o Ctrl+V (⌘V en la Mac).'); }
    catch { toast('warn', 'No se pudo copiar: selecciónalo y cópialo a mano.'); }
  };
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-md border border-border bg-muted p-2">
      <code className="min-w-0 flex-1 bg-transparent px-2 py-0 font-mono text-sm break-all select-all">{texto}</code>
      <BotonIcono icono="copy" etiqueta="Copiar el comando" className="print:hidden" onClick={() => void copiar()} />
    </div>
  );
}

/** Lo que se teclea o se elige en una pantalla, resaltado igual en toda la guía. */
export const T = ({ children }: { children: ReactNode }) => <b className="font-semibold text-foreground">{children}</b>;

export function Paso({ n, id, titulo, icono, listo, onListo, children }: {
  n: number; id: string; titulo: string; icono: string; listo: boolean; onListo: (v: boolean) => void; children: ReactNode;
}) {
  return (
    <Tarjeta libre como="article" id={`paso-${id}`} aria-labelledby={`paso-${id}-t`} clase={cn('grid min-w-0 scroll-mt-24 gap-4 p-4 sm:p-6 break-inside-avoid', listo && 'opacity-80')}>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <h2 id={`paso-${id}-t`} className="m-0 flex min-w-0 items-center gap-2 text-base font-semibold">
          <span className={cn('grid size-8 flex-none place-items-center rounded-full text-sm', listo ? 'bg-ok text-white' : 'bg-primary/10 text-primary')} aria-hidden>
            {listo ? <Icono n="check" /> : n}</span>
          <span className="min-w-0 break-words"><Icono n={icono} className="mr-2 inline size-4 text-muted-foreground" />{titulo}</span>
        </h2>
        <Casilla amplia etiqueta="Listo" checked={listo} onCheckedChange={(v) => onListo(v === true)} className="items-center pointer-coarse:min-h-12 print:hidden" />
      </header>
      <div className="grid min-w-0 gap-4 text-sm">{children}</div>
    </Tarjeta>
  );
}
