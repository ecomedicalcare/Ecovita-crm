import type { CategoriaPacs, PlantillaAdminPacs } from '@ecovita/shared';
import { abrirMenu, BotonEnlace, BotonIcono, fecha, hace, Icono, Paginacion, Tarjeta as TarjetaKit, toast, type ItemMenu } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { conVar } from '../comun/clases';
import { CUERPO, EtiquetaClase, Secciones, TARJETA } from './piezas';
import * as api from '../api';
import { useArrastre } from './arrastre';
import type { AccionesPl } from './Grupo';
import { corto, textoPlano } from './util';
import { textoUso, usoCorto } from './lista';

/**
 * Vista Tarjetas (pl-grid de pacs-plantillas.js): cuadrícula de 12 por página en el orden de «Plantillas rápidas», que se
 * cambia ARRASTRANDO la tarjeta (o Alt + flechas, o «Mover al inicio / al final» del menú). Cada tarjeta: clasificación,
 * nombre, tipo de estudio, categoría, extracto de hallazgos, impresión, secciones con texto, fecha y acciones.
 */
export const POR_PAGINA = 12;
interface P { lista: PlantillaAdminPacs[]; pagina: number; irPagina: (n: number) => void; catDe: (p: PlantillaAdminPacs) => CategoriaPacs | null; a: AccionesPl; modalidad: string;
  reordenar: (nuevo: number[]) => Promise<void> }

function Tarjeta({ p, i, cat, a, modalidad, hueco, menu }: { p: PlantillaAdminPacs; i: number; cat: CategoriaPacs | null; a: AccionesPl; modalidad: string; hueco: boolean; menu: (b: HTMLElement) => void }) {
  const pat = p.clasificacion === 'patologica', hall = textoPlano(p.hallazgos), conc = textoPlano(p.conclusion);
  return (
    <TarjetaKit libre como="article" data-id={p.id} tabIndex={0} aria-label={`${p.nombre}. Alt más flechas para moverla`} ref={conVar('--i', i)}
      clase={cn(TARJETA, 'group cursor-grab touch-pan-y select-none', !p.activa && 'is-off bg-muted', pat && 'is-pat', hueco && 'arrastre-hueco')}>
      <header className="flex flex-wrap items-center gap-2 px-4 pt-4">
        <span className="-ml-2 inline-flex h-7 w-5 items-center justify-center text-muted-foreground opacity-45 group-hover:opacity-100" title="Arrastra para cambiar el orden (o Alt + flechas)" aria-hidden="true"><Icono n="grip-vertical" className="size-4" /></span>
        <EtiquetaClase pat={pat} />
        {!p.activa && <Insignia tono="neutro" icono="pause">Inactiva</Insignia>}
        <BotonIcono icono="ellipsis-vertical" etiqueta={`Más acciones de ${p.nombre}`} className="ml-auto" onClick={(e) => menu(e.currentTarget)} />
      </header>
      <button type="button" data-cuerpo="" className={CUERPO} onClick={() => a.ver(p)} title="Vista previa del documento">
        <h3 className={cn('m-0 text-base leading-snug font-bold break-words', !p.activa && 'opacity-60')}>{p.nombre}</h3>
        <p className="m-0 text-xs font-semibold break-words text-muted-foreground">{p.tipo || 'Sin tipo de estudio'}</p>
        <p className="m-0 text-2xs text-muted-foreground" title={textoUso(p)}>{usoCorto(p)}</p>
        {cat && <p className="m-0 inline-flex max-w-full items-center gap-2 justify-self-start rounded-full bg-muted px-2 py-0.5 text-2xs font-semibold break-words" ref={conVar('--cc', cat.color)}>
          <i className="size-2 flex-none rounded-full punto-categoria" aria-hidden="true" />{cat.nombre}</p>}
        <p className={cn('m-0 line-clamp-4 text-sm leading-relaxed text-muted-foreground', !p.activa && 'opacity-60')}>{hall ? corto(hall, 190) : 'Sin hallazgos.'}</p>
        {conc && <p className="m-0 flex items-start gap-2 rounded-md bg-muted p-2 text-xs leading-snug font-semibold text-foreground [&>svg]:mt-0.5 [&>svg]:size-3.5 [&>svg]:flex-none"><Icono n="stethoscope" /> {corto(conc, 110)}</p>}
      </button>
      <Secciones p={p} className="px-4" />
      <footer className="mt-2 flex items-center justify-between gap-2 border-t border-dashed border-border px-4 py-2">
        <small className="inline-flex min-w-0 items-center gap-2 truncate text-2xs text-muted-foreground @max-xs:hidden [&>svg]:size-3.5" title={p.actualizado ? fecha(p.actualizado) : ''}>{p.actualizado ? <><Icono n="history" /> {hace(p.actualizado)}</> : null}</small>
        <span className="ml-auto inline-flex flex-none gap-1">
          <BotonEnlace variante="ghost" tamano="sm" icono="copy" href={api.rutas.plantilla('nueva', { dup: p.id, modalidad })} title="Duplicar" aria-label="Duplicar" />
          <BotonIcono icono="eye" etiqueta="Vista previa del documento" onClick={() => a.ver(p)} />
          <BotonEnlace variante="soft" tamano="sm" icono="pencil" href={api.rutas.plantilla(p.id)}>Editar</BotonEnlace>
        </span>
      </footer>
    </TarjetaKit>
  );
}

export function Tarjetas({ lista, pagina, irPagina, catDe, a, modalidad, reordenar }: P) {
  const total = lista.length, paginas = Math.max(1, Math.ceil(total / POR_PAGINA)), pg = Math.min(pagina, paginas), desde = (pg - 1) * POR_PAGINA;
  const pag = lista.slice(desde, desde + POR_PAGINA), porId = new Map(pag.map((p) => [p.id, p]));
  const guardar = (nuevo: number[]) => { reordenar(nuevo).then(() => toast('ok', 'Orden guardado. «Plantillas rápidas» del informe sale igual.')).catch((e) => { toast('error', (e as Error).message); dr.reponer(); }); };
  const dr = useArrastre(pag.map((p) => p.id), guardar, total > 1);
  const aPos = (id: number, pos: number) => { const l = lista.map((p) => p.id).filter((x) => x !== id); l.splice(pos, 0, id); void reordenar(l).catch((e) => toast('error', (e as Error).message)); };
  const menu = (b: HTMLElement, p: PlantillaAdminPacs) => {
    const i = lista.indexOf(p);
    abrirMenu(b, [
      { ico: 'eye', txt: 'Vista previa', fn: () => a.ver(p) },
      { ico: 'pencil', txt: 'Editar', href: api.rutas.plantilla(p.id) },
      { ico: 'copy', txt: 'Duplicar', href: api.rutas.plantilla('nueva', { dup: p.id, modalidad }) },
      i > 0 && { ico: 'arrow-up', txt: 'Mover al inicio', fn: () => aPos(p.id, 0) },
      i >= 0 && i < total - 1 && { ico: 'arrow-down', txt: 'Mover al final', fn: () => aPos(p.id, total - 1) },
      '-',
      p.activa ? { ico: 'pause', txt: 'Desactivar', fn: () => a.activar(p) } : { ico: 'play', txt: 'Reactivar', fn: () => a.activar(p) },
      { ico: 'trash-2', txt: 'Enviar a la papelera', danger: true, fn: () => a.papelera(p) },
    ] as ItemMenu[]);
  };
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3" ref={dr.ref} {...dr.props}>
        {dr.orden.map((id, i) => { const p = porId.get(id); return p ? <Tarjeta key={id} p={p} i={i} cat={catDe(p)} a={a} modalidad={modalidad} hueco={dr.agarre === id} menu={(b) => menu(b, p)} /> : null; })}
      </div>
      {paginas > 1 && <TarjetaKit libre como="div"><Paginacion pagina={pg} paginas={paginas} total={total} desde={desde + 1} hasta={desde + pag.length} onIr={irPagina} /></TarjetaKit>}
    </>
  );
}
