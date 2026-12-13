import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { BotonIcono } from './Boton';
import { abrirMenu, type ItemMenu } from './Menu';

/**
 * Acciones del encabezado de una página (`.ck-actions`), app-7 P4 (Carlos, 13-dic-2026, docs/plan-vista-app.md): en el
 * celular solo queda a la vista la acción principal (el hijo `.ck-btn--primary`, o el que lleve `data-principal` si no es
 * de ese color) y lo demás va al menú «⋯», como en
 * Salesforce, HubSpot o Dynamics. En tablet y escritorio se ve igual que antes: todos los hijos como botones y, si hay
 * `mas`, el «⋯» de siempre con esas opciones.
 *
 * - `children`: los botones de siempre (secundarios y el principal), tal cual se ven en tablet y escritorio.
 * - `celular`: los secundarios como opciones del «⋯» del celular (mismo texto e ícono que su botón).
 * - `mas`: opciones que ya vivían en un «⋯» (también salen en el del celular, después de `celular`).
 */
export function AccionesCabecera({ children, celular, mas = [], etiquetaMas = 'Más acciones', className }: {
  children?: ReactNode;
  celular: ItemMenu[];
  mas?: ItemMenu[];
  etiquetaMas?: string;
  className?: string;
}) {
  const hayMas = mas.some(Boolean);
  const todo: ItemMenu[] = hayMas && celular.some(Boolean) ? [...celular, '-', ...mas] : [...celular, ...mas];
  return (
    <div className={cn('ck-actions', SOLO_PRINCIPAL, className)}>
      {children}
      {hayMas && <BotonIcono icono="ellipsis-vertical" etiqueta={etiquetaMas} className="max-md:hidden!" onClick={(e) => abrirMenu(e.currentTarget, mas)} />}
      {todo.some(Boolean) && (
        <BotonIcono data-acc-menu="" icono="ellipsis-vertical" etiqueta="Más acciones" className="md:hidden! max-md:order-3!" onClick={(e) => abrirMenu(e.currentTarget, todo)} />
      )}
    </div>
  );
}

/**
 * En el celular se oculta todo hijo que no sea el principal ni el «⋯» del celular, y el principal comparte su fila con el
 * «⋯» (el CSS viejo del kit lo mandaba solo a otra fila; `!` porque ese CSS no tiene capa). En menos de 300 px sigue la
 * regla del kit: cada uno en su fila.
 */
const SOLO_PRINCIPAL =
  'max-md:[&>:not(.ck-btn--primary):not([data-principal]):not([data-acc-menu])]:hidden! max-sm:[&>.ck-btn--primary]:basis-0! max-sm:[&>.ck-btn--primary]:order-none! xxs:[&>.ck-btn--primary]:basis-full!';
