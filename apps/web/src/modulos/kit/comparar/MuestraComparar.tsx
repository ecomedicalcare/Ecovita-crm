import { Movimiento } from '@/components/ecognia/Movimiento';
import { Controles } from './Controles';
import { Datos } from './Datos';
import { Elegidas } from './Elegidas';
import { Fechas } from './Fechas';
import { Ventanas } from './Ventanas';

/**
 * Kit vs shadcn: componentes de shadcn/ui que todavía no usa el CRM, cada uno al lado de su equivalente del kit (si lo
 * hay), con nuestros tokens, claro y oscuro y la paleta de Personalizar. Sirve para decidir cuáles reemplazan piezas
 * del kit. Las que ya se usan están en la pestaña «Primitivas nuevas».
 */
export default function MuestraComparar() {
  return (
    <Movimiento>
      <div className="mt-4 grid gap-4">
        <h2 className="m-0 text-base font-bold">Nuevas en el kit</h2>
        <Elegidas />
        <h2 className="m-0 mt-4 text-base font-bold">shadcn tal cual, al lado del kit</h2>
        <Ventanas />
        <Controles />
        <Datos />
        <Fechas />
      </div>
    </Movimiento>
  );
}
