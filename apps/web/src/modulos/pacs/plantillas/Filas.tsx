import type { PlantillaAdminPacs } from '@ecovita/shared';
import { BotonEnlace, BotonIcono, Celda, CeldaAcciones, Fila, Tabla, hace } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { EtiquetaClase, Secciones } from './piezas';
import * as api from '../api';
import { menuPl, type AccionesPl } from './Grupo';
import { corto, textoPlano } from './util';
import { textoUso, usoCorto } from './lista';

/**
 * Vista «Tabla» de un tipo de estudio: la Tabla del kit (la de Órdenes) con las mismas funciones
 * que la tarjeta —vista previa al tocar la fila, subir/bajar, Editar y el menú ⋯—, más compacta: una fila por plantilla.
 */
export function FilasPl({ filas, a, modalidad }: { filas: { p: PlantillaAdminPacs; primera: boolean; ultima: boolean }[]; a: AccionesPl; modalidad: string }) {
  return (
    <Tabla etiqueta="Plantillas" clase="filas-plantillas" cols="var(--cols-pl)" cabeceras={['Plantilla', 'Clasificación', 'Secciones', 'Actualizada', 'Orden']}>
      {filas.map(({ p, primera, ultima }) => {
        const pat = p.clasificacion === 'patologica', hall = textoPlano(p.hallazgos);
        return (
          <Fila key={p.id} clase={cn(!p.activa && 'opacity-60')} onAbrir={() => a.ver(p)}>
            <Celda principal etiqueta="Plantilla" clase="grid gap-1"><b className="text-sm break-words">{p.nombre}</b>{!p.activa && <Insignia tono="neutro" icono="pause" className="justify-self-start">Inactiva</Insignia>}
              <span className="truncate text-xs text-muted-foreground">{hall ? corto(hall, 120) : 'Sin hallazgos.'}</span></Celda>
            <Celda libre etiqueta="Clasificación"><EtiquetaClase pat={pat} /></Celda>
            <Celda libre etiqueta="Secciones"><Secciones p={p} className="flex-nowrap" /></Celda>
            <Celda libre etiqueta="Actualizada" clase="grid text-xs text-muted-foreground"><span>{p.actualizado ? hace(p.actualizado) : '—'}</span><span title={textoUso(p)}>{usoCorto(p)}</span></Celda>
            <Celda libre etiqueta="Orden" clase="inline-flex gap-1">
              <BotonIcono icono="arrow-up" etiqueta={`Subir ${p.nombre}`} disabled={primera} onClick={() => a.mover(p, -1)} />
              <BotonIcono icono="arrow-down" etiqueta={`Bajar ${p.nombre}`} disabled={ultima} onClick={() => a.mover(p, 1)} /></Celda>
            <CeldaAcciones>
              <BotonEnlace variante="soft" tamano="sm" icono="pencil" href={api.rutas.plantilla(p.id)}>Editar</BotonEnlace>
              <BotonIcono icono="ellipsis-vertical" etiqueta={`Más acciones de ${p.nombre}`} onClick={(e) => menuPl(e.currentTarget, p, a, modalidad, primera, ultima)} />
            </CeldaAcciones>
          </Fila>
        );
      })}
    </Tabla>
  );
}
