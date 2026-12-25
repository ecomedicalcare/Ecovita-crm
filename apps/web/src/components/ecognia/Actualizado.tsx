import { useEffect, useState } from 'react';
import { Icono } from '@/kit/Icono';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { textoHace } from './hace';

export { textoHace };

/** Vuelve a pintar cada 15 s para que el «hace…» avance. */
export function useHace(en: number) {
  const [, tic] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => tic((x) => x + 1), 15_000);
    return () => window.clearInterval(id);
  }, []);
  return en ? textoHace(en) : 'Actualizando…';
}

/**
 * «Actualizado hace…» con su botón de refrescar (ui-3 D5, Carlos 11-dic-2026): va a la derecha de la cabecera de cada
 * módulo, en lugar de «tirar para refrescar». `en` es la hora de la última consulta (`useConsulta().en`); los datos
 * también se refrescan solos al volver a la pestaña (lib/consulta.ts).
 */
export function Actualizado({
  en,
  actualizando,
  onRefrescar,
  className,
}: {
  en: number;
  actualizando?: boolean;
  onRefrescar: () => unknown;
  className?: string;
}) {
  const texto = useHace(en);
  return (
    <span className={cn('inline-flex items-center gap-2 text-xs text-muted-foreground', className)}>
      <span aria-live="off">{actualizando ? 'Actualizando…' : texto}</span>
      <Button
        variant="ghost"
        size="icon"
        className="size-8 pointer-coarse:size-12"
        aria-label="Refrescar"
        disabled={actualizando}
        onClick={() => void onRefrescar()}
      >
        <Icono n="refresh-cw" className={cn(actualizando && 'animable:animate-spin')} />
      </Button>
    </span>
  );
}
