import type { PlantillaAdminPacs } from '@ecovita/shared';
import { BotonEnlace, BotonIcono, hace } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { conVar } from '../comun/clases';
import { EtiquetaClase, Secciones } from './piezas';
import * as api from '../api';
import { menuPl, type AccionesPl } from './Grupo';
import { corto, textoPlano } from './util';
import { textoUso, usoCorto } from './lista';

/**
 * Vista «Tabla» de un tipo de estudio: la lista del kit (.ck-lista + .ck-filas, la de Órdenes) con las mismas funciones
 * que la tarjeta —vista previa al tocar la fila, subir/bajar, Editar y el menú ⋯—, más compacta: una fila por plantilla.
 */
export function FilasPl({ filas, a, modalidad }: { filas: { p: PlantillaAdminPacs; primera: boolean; ultima: boolean }[]; a: AccionesPl; modalidad: string }) {
  return (
    <div className="ck-filas-cont"><div className="ck-filas is-sinchk filas-plantillas" role="table" aria-label="Plantillas">
      <div className="ck-fila is-cab" role="row">
        <span role="columnheader">Plantilla</span><span role="columnheader">Clasificación</span><span role="columnheader">Secciones</span>
        <span role="columnheader">Actualizada</span><span role="columnheader">Orden</span><span role="columnheader" className="ck-fila__acts">Acciones</span>
      </div>
      {filas.map(({ p, primera, ultima }, i) => {
        const pat = p.clasificacion === 'patologica', hall = textoPlano(p.hallazgos);
        return (
          <div key={p.id} role="row" className={cn('ck-fila is-click', !p.activa && 'opacity-60')} ref={conVar('--i', i)}
            onClick={(e) => { if (!(e.target as HTMLElement).closest('a, button, input, select')) a.ver(p); }}>
            <div className="ck-fila__main grid min-w-0 gap-1"><b className="text-sm break-words">{p.nombre}</b>{!p.activa && <Insignia tono="neutro" icono="pause" className="justify-self-start">Inactiva</Insignia>}
              <span className="truncate text-xs text-muted-foreground">{hall ? corto(hall, 120) : 'Sin hallazgos.'}</span></div>
            <span><EtiquetaClase pat={pat} /></span>
            <Secciones p={p} className="flex-nowrap" />
            <span className="grid text-xs text-muted-foreground"><span>{p.actualizado ? hace(p.actualizado) : '—'}</span><span title={textoUso(p)}>{usoCorto(p)}</span></span>
            <span className="inline-flex gap-1">
              <BotonIcono icono="arrow-up" etiqueta={`Subir ${p.nombre}`} disabled={primera} onClick={() => a.mover(p, -1)} />
              <BotonIcono icono="arrow-down" etiqueta={`Bajar ${p.nombre}`} disabled={ultima} onClick={() => a.mover(p, 1)} /></span>
            <span className="ck-fila__acts inline-flex items-center justify-end gap-1">
              <BotonEnlace variante="soft" tamano="sm" icono="pencil" href={api.rutas.plantilla(p.id)}>Editar</BotonEnlace>
              <BotonIcono icono="ellipsis-vertical" etiqueta={`Más acciones de ${p.nombre}`} onClick={(e) => menuPl(e.currentTarget, p, a, modalidad, primera, ultima)} />
            </span>
          </div>
        );
      })}
    </div></div>
  );
}
