import { MuestraBotonesEstados, MuestraOpcionesEstados } from './BotonesYOpciones';
import { MuestraCamposEstados, MuestraTiempoEstados } from './Campos';

/**
 * Pestaña «Controles» del kit (ui-2 fase 3, 10-dic-2026): todas las piezas de ui-2 con sus estados, una vez cada una.
 * Es la referencia para las fases M1 de cada módulo: si un control no está aquí, no existe en el kit.
 */
export default function MuestraControles() {
  return (
    <div className="mt-6 flex flex-col gap-6">
      <MuestraBotonesEstados />
      <MuestraCamposEstados />
      <MuestraTiempoEstados />
      <MuestraOpcionesEstados />
    </div>
  );
}
