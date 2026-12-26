import type { CategoriaPacs, PlantillaAdminPacs } from '@ecovita/shared';
import { abrirMenu, BotonEnlace, Tarjeta, type ItemMenu } from '@/kit';
import { Seleccion } from '@/components/ecognia/Campos';
import { cn } from '@/lib/utils';
import { conVar } from '../comun/clases';
import * as api from '../api';
import { SIN_TIPO, type Grupo as G } from './usePlantillas';
import { FilasPl } from './Filas';

/**
 * Un tipo de estudio con sus plantillas (Normales primero): en la cabecera la categoría del estudio —se cambia aquí
 * mismo, la siguen todas sus plantillas— y «Nueva para este estudio». Cada tarjeta: clasificación, estado, extracto,
 * secciones con texto, subir/bajar (el orden de «Plantillas rápidas») y su menú.
 */
export interface AccionesPl { ver: (p: PlantillaAdminPacs) => void; activar: (p: PlantillaAdminPacs) => void; papelera: (p: PlantillaAdminPacs) => void;
  mover: (p: PlantillaAdminPacs, paso: -1 | 1) => void; clasificar: (tipo: string, cat: number) => void; reordenar: (visibles: number[]) => Promise<void> }

/** Menú ⋯ de una plantilla (el mismo en tarjeta y en tabla). */
export function menuPl(b: HTMLElement, p: PlantillaAdminPacs, a: AccionesPl, modalidad: string, primera: boolean, ultima: boolean) {
  abrirMenu(b, [
    { ico: 'eye', txt: 'Vista previa del documento', fn: () => a.ver(p) },
    { ico: 'pencil', txt: 'Editar', href: api.rutas.plantilla(p.id) },
    { ico: 'copy', txt: 'Duplicar', href: api.rutas.plantilla('nueva', { dup: p.id, modalidad }) },
    !primera && { ico: 'arrow-up', txt: 'Subir', fn: () => a.mover(p, -1) },
    !ultima && { ico: 'arrow-down', txt: 'Bajar', fn: () => a.mover(p, 1) },
    '-',
    p.activa ? { ico: 'pause', txt: 'Desactivar', fn: () => a.activar(p) } : { ico: 'play', txt: 'Reactivar', fn: () => a.activar(p) },
    { ico: 'trash-2', txt: 'Enviar a la papelera', danger: true, fn: () => a.papelera(p) },
  ] as ItemMenu[]);
}

export function Grupo({ g, cats, a, modalidad, filtrado }: { g: G; cats: CategoriaPacs[]; a: AccionesPl; modalidad: string; filtrado: boolean }) {
  const sinTipo = g.tipo === SIN_TIPO;
  const bloque = (cl: 'normal' | 'patologica') => g.plantillas.filter((p) => p.clasificacion === cl);
  return (
    <Tarjeta libre clase={cn('grid min-w-0 gap-4 p-4', g.cat && 'borde-categoria')} ref={g.cat ? conVar('--cc', g.cat.color) : undefined}>
      <header className="flex flex-wrap items-center gap-2">
        <div className="flex min-w-0 flex-1 basis-48 flex-wrap items-baseline gap-2"><h3 className="m-0 text-base font-bold break-words">{g.tipo}</h3>
          <span className="text-xs text-muted-foreground">{g.plantillas.length} {g.plantillas.length === 1 ? 'plantilla' : 'plantillas'}</span></div>
        {!sinTipo && cats.length > 0 && <Seleccion aria-label={`Categoría de ${g.tipo}`} className="w-48 max-sm:w-full" valor={String(g.cat?.id ?? 0)} onCambiar={(v) => a.clasificar(g.tipo, Number(v))}
          opciones={[{ valor: '0', etiqueta: 'Sin categoría' }, ...cats.map((c) => ({ valor: String(c.id), etiqueta: c.nombre }))]} />}
        {!sinTipo && <BotonEnlace variante="ghost" tamano="sm" icono="plus" href={api.rutas.plantilla('nueva', { modalidad, tipo: g.tipo })}>Nueva</BotonEnlace>}
      </header>
      <FilasPl filas={(['normal', 'patologica'] as const).flatMap((cl) => { const l = bloque(cl); return l.map((p, i) => ({ p, primera: filtrado || i === 0, ultima: filtrado || i === l.length - 1 })); })} a={a} modalidad={modalidad} />
    </Tarjeta>
  );
}
