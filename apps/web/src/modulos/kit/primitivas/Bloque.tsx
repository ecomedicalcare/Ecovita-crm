import type { ReactNode } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

/** Una tarjeta del catálogo: pieza nueva (shadcn) a la izquierda y su equivalente del kit viejo a la derecha. */
export function Bloque({
  titulo,
  nota,
  nueva,
  vieja,
  origen = 'components/ui',
  ancho = false,
}: {
  titulo: string;
  /** Carpeta de la pieza nueva (se muestra en la etiqueta). */
  origen?: string;
  nota?: string;
  nueva: ReactNode;
  vieja?: ReactNode;
  /** La muestra ocupa todo el ancho (tablas). */
  ancho?: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{titulo}</CardTitle>
        {nota && <CardDescription>{nota}</CardDescription>}
      </CardHeader>
      <CardContent className={ancho ? 'grid gap-6' : 'grid gap-6 lg:grid-cols-2'}>
        <div className="flex min-w-0 flex-col gap-3">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Nueva · {origen}</p>
          {nueva}
        </div>
        {vieja && (
          <div className="flex min-w-0 flex-col gap-3 border-t border-border pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Actual · kit</p>
            {vieja}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** Fila que se ajusta y pasa a varias líneas en pantallas angostas. */
export const Fila = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap items-center gap-2">{children}</div>
);
