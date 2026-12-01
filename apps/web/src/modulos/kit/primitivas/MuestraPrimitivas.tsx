import { Movimiento } from '@/components/ecognia/Movimiento';
import { Acciones } from './Acciones';
import { Campos } from './Campos';
import { Capas } from './Capas';
import { Datos } from './Datos';

/**
 * Primitivas nuevas (shadcn/ui sobre Radix, plan CSS propio tw-2) al lado de su equivalente del kit actual.
 * Es el catálogo vivo de R10: una pieza que no está aquí no se usa en los módulos.
 */
export default function MuestraPrimitivas() {
  return (
    <Movimiento>
      <div className="mt-4 grid gap-4">
        <Acciones />
        <Campos />
        <Capas />
        <Datos />
      </div>
    </Movimiento>
  );
}
