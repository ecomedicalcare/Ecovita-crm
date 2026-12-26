import type { DatosPlantillasIm } from '@ecovita/shared';
import type { Borrador } from '../useBorrador';
import { EditorTipo } from './Editor';
import { ListaTipos } from './Lista';
import { PreviaTipo } from './Previa';
import { Tarjeta } from '@/kit';
import { SEC, SEC_CAB } from '../clases';

/**
 * «Plantillas rápidas» (RONDA 52 del CRM): cada plantilla es un tipo de documento. Su color pinta el PDF y el módulo,
 * y sus líneas son las fichas que se tocan al emitir en Recetas y Órdenes. Lista · editor · vista previa en vivo.
 */
export function SeccionTipos({ d, b }: { d: DatosPlantillasIm; b: Borrador }) {
  return (
    <section className={SEC}>
      <header className={SEC_CAB}><h2>Tipos y plantillas rápidas</h2>
        <p>Cada plantilla es un tipo de documento: <b>su color pinta el PDF</b> y el módulo, y sus líneas son las fichas que se tocan al emitir una receta u orden.</p></header>
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-tipos-medio xl:grid-cols-tipos">
        <ListaTipos b={b} uso={d.uso} />
        <Tarjeta clase="min-w-0 p-4"><EditorTipo b={b} /></Tarjeta>
        {b.aj && <PreviaTipo d={d} aj={b.aj} p={b.actual} />}
      </div>
    </section>
  );
}
