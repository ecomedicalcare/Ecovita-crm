import { Icono } from '@/kit';
import { Button } from '@/components/ui/button';

/** eco-8: abre la recepcionista en línea. Secundario: la acción principal de la página sigue siendo reservar. */
export function BotonRecepcion({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="outline" data-recepcion className="h-auto min-h-12 justify-start gap-2 px-4 py-2 text-left whitespace-normal sm:justify-self-start" onClick={onClick}>
      <Icono n="headset" className="size-4 flex-none text-primary dark:text-primary-claro" />
      ¿Dudas? Pregunte a la recepcionista
    </Button>
  );
}
