import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Nombre completo del servicio debajo de su campo (Carlos, 29-dic-2026, «como lo hace Kontab»): en las líneas que se
 * facturan (cita, factura, cotización…) el campo es angosto y el nombre largo se corta. Cuando el texto no cabe en el
 * campo, se repite entero debajo, en letra chica y en varias líneas; si cabe, no se repite (no dice lo mismo dos veces).
 */
export function NombreCompleto({
  texto,
  className,
  children,
}: {
  texto: string;
  className?: string;
  children: ReactNode;
}) {
  const caja = useRef<HTMLDivElement>(null);
  const [cortado, setCortado] = useState(false);
  useLayoutEffect(() => {
    const el = caja.current?.querySelector('input');
    if (!el) return;
    const medir = () => setCortado(el.scrollWidth > el.clientWidth + 1);
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [texto]);
  return (
    <div ref={caja} className={cn('grid min-w-0 gap-1', className)}>
      {children}
      {cortado && texto.trim() && (
        <p className="m-0 px-1 text-xs leading-snug break-words text-muted-foreground">{texto}</p>
      )}
    </div>
  );
}
