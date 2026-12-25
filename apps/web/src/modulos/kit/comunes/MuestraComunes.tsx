import { Movimiento } from '@/components/ecognia/Movimiento';
import { Contenido } from './Contenido';
import { Datos } from './Datos';
import { Proceso } from './Proceso';
import { Formularios } from './Formularios';
import { Clinicos } from './Clinicos';
import { Eleccion } from './Eleccion';
import { Estados } from './Estados';
import { Insignias } from './Insignias';

/**
 * Piezas comunes (docs/criterios-homogeneidad.md §4, paso 2): una sola pieza por papel para todo el CRM, con sus
 * estados (normal, hover, foco, elegido, deshabilitado, ocupado, error) en claro y oscuro. Ningún módulo las usa
 * todavía: esperan la aprobación de Carlos.
 */
export default function MuestraComunes() {
  return (
    <Movimiento>
      <div className="mt-4 grid gap-4">
        <Insignias />
        <Eleccion />
        <Contenido />
        <Estados />
        <Datos />
        <Proceso />
        <Clinicos />
        <Formularios />
      </div>
    </Movimiento>
  );
}
