import { Boton } from '@/kit';

/** eco-11 · Al terminar un recorrido, si sirvió. eco-15: la pregunta la hace Eco en el título, contesta según la respuesta y un «No» le llega al superadministrador. */
export function OpinionRecorrido({ ocupado, onOpinar }: { ocupado: boolean; onOpinar: (si: boolean) => void }) {
  const TOQUE = 'min-h-10 flex-1 pointer-coarse:min-h-12';
  return (
    <div role="group" aria-label="¿Te sirvió este recorrido?" className="flex gap-2">
      <Boton icono="thumbs-up" className={TOQUE} disabled={ocupado} onClick={() => onOpinar(true)}>Sí</Boton>
      <Boton icono="thumbs-down" className={TOQUE} disabled={ocupado} onClick={() => onOpinar(false)}>No</Boton>
    </div>
  );
}
