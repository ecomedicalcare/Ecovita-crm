import type { DatosPlantillasIm } from '@ecovita/shared';
import type { Borrador } from '../useBorrador';
import { EditorTipo } from './Editor';
import { ListaTipos } from './Lista';
import { PreviaTipo } from './Previa';

/**
 * «Plantillas rápidas» (RONDA 52 del CRM): cada plantilla es un tipo de documento. Su color pinta el PDF y el módulo,
 * y sus líneas son las fichas que se tocan al emitir en Recetas y Órdenes. Lista · editor · vista previa en vivo.
 */
export function SeccionTipos({ d, b }: { d: DatosPlantillasIm; b: Borrador }) {
  return (
    <section className="pl-sec">
      <header className="pl-sec__cab"><h2>Tipos y plantillas rápidas</h2>
        <p>Cada plantilla es un tipo de documento: <b>su color pinta el PDF</b> y el módulo, y sus líneas son las fichas que se tocan al emitir una receta u orden.</p></header>
      <div className="pl-tipos">
        <ListaTipos b={b} uso={d.uso} />
        <div className="ck-card pl-tipos__ed"><EditorTipo b={b} /></div>
        {b.aj && <PreviaTipo d={d} aj={b.aj} p={b.actual} />}
      </div>
    </section>
  );
}
