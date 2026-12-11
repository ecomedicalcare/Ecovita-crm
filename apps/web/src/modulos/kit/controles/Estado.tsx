import type { ReactNode } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

/**
 * Pestaña «Controles» del kit (ui-2 fase 3, 10-dic-2026): una tarjeta por pieza, con cada estado rotulado debajo de su
 * muestra. Espaciado según docs/reglas-espaciado.md: 8 px dentro de un grupo (gap-2), 24 entre grupos (gap-6) y la
 * tarjeta con el mismo relleno en los 4 lados.
 */
export function Pieza({ titulo, nota, children }: { titulo: string; nota: string; children: ReactNode }) {
  return (
    <Card className="gap-6 p-6 max-sm:p-4">
      <CardHeader className="gap-2 px-0">
        <CardTitle>{titulo}</CardTitle>
        <CardDescription>{nota}</CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-6 px-0 sm:grid-cols-2 xl:grid-cols-3">{children}</CardContent>
    </Card>
  );
}

/** Un estado: la muestra arriba y su nombre debajo, en gris y más chico (una jerarquía: la pieza manda). */
export function Estado({ nombre, children }: { nombre: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex min-w-0 flex-wrap items-center gap-2">{children}</div>
      <p className="text-xs text-muted-foreground">{nombre}</p>
    </div>
  );
}
