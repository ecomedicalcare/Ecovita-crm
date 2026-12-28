import { Alternar } from '../Alternar';
import * as C from './clases';
import { BotonIcono } from '../Boton';
import type { Vista } from './useVista3D';

/**
 * `Alternar` 2D · 3D para la cabecera de una tarjeta de gráfica (sin contenedor a lo ancho) y, solo en 3D, «Girar la
 * vista». Va con `useVista3D`: const [vista, setVista, giro, girar] = useVista3D('dash:7:citas').
 */
export function ConmutadorVista({ vista, onVista, onGirar }: { vista: Vista; onVista: (v: Vista) => void; onGirar?: () => void }) {
  return (
    <span className={C.CONM}>
      <Alternar etiqueta="Vista de la gráfica" valor={vista} onCambiar={(v) => onVista(v as Vista)}
        opciones={[{ valor: '2d', etiqueta: '2D' }, { valor: '3d', etiqueta: '3D' }]} />
      {vista === '3d' && onGirar && <BotonIcono icono="rotate-cw" etiqueta="Girar la vista 3D" onClick={onGirar} />}
    </span>
  );
}
