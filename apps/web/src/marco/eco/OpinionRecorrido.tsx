import { Boton } from '@/kit';

/** eco-11 · Al terminar un recorrido, si sirvió. Lo ve el superadministrador junto a quién lo terminó. */
export function OpinionRecorrido({ valor, onOpinar }: { valor: boolean | null; onOpinar: (si: boolean) => void }) {
  if (valor !== null) return <p role="status" className="m-0 text-sm text-muted-foreground">{valor ? 'Gracias por avisar.' : 'Gracias. Lo revisará quien administra Ecognia.'}</p>;
  return (
    <div role="group" aria-label="¿Te sirvió este recorrido?" className="flex flex-wrap items-center gap-2 text-sm">
      <span className="mr-auto">¿Te sirvió?</span>
      <Boton tamano="sm" className="min-h-10 min-w-12 pointer-coarse:min-h-12" onClick={() => onOpinar(true)}>Sí</Boton>
      <Boton tamano="sm" className="min-h-10 min-w-12 pointer-coarse:min-h-12" onClick={() => onOpinar(false)}>No</Boton>
    </div>
  );
}
