import type { DatosBitacora, FilaBitacora } from '@ecovita/shared';
import { CAT_INFO } from '@ecovita/shared';
import { BotonIcono, Celda, CeldaAcciones, CeldaPrincipal, Codigo, Fila as FilaKit, Icono, Paginacion, Tabla, Vacio } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';

/** Lista de la bitácora con la tabla del kit (título «Acciones») y la paginación del kit dentro de la lista. */
const fh = (iso: string) => new Date(iso).toLocaleString('es-DO', { day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit' });
const COLS = 'minmax(16rem, 2.6fr) minmax(9rem, 1.1fr) minmax(7rem, .8fr) minmax(8rem, .9fr) 3.5rem';
const PEQUENO = 'text-xs text-muted-foreground';

function Fila({ x, ver, persona }: { x: FilaBitacora; ver: (id: number) => void; persona: (uid: number) => void }) {
  const [l, c, ic] = CAT_INFO[x.cat];
  return (
    <FilaKit onAbrir={() => ver(x.id)}>
      <CeldaPrincipal inicio={<span className="grid size-9 flex-none place-items-center rounded-xl bg-k/12 text-k [&_svg]:size-4.5" style={{ ['--k' as string]: c }} title={l}><Icono n={ic} /></span>}
        nombre={<span className="line-clamp-2 wrap-anywhere">{x.descripcion || x.accion}</span>}
        detalle={<span className="flex flex-wrap items-center gap-1"><Codigo>{x.accion}</Codigo>{x.cambios && <span className="ml-1 inline-flex items-center gap-1 text-2xs text-primary dark:text-primary-claro [&_svg]:size-3"><Icono n="git-compare" /> antes / después</span>}</span>} />
      <Celda etiqueta="Persona">{x.uid ? <button type="button" className="border-0 bg-transparent p-0 text-left pointer-coarse:min-h-12 font-bold text-foreground underline decoration-dotted underline-offset-3" onClick={() => persona(x.uid!)} title="Filtrar por esta persona">{x.usuario}</button> : <b>{x.usuario}</b>}<small className={PEQUENO}>{x.rol}</small></Celda>
      <Celda etiqueta="Módulo"><Insignia>{x.modulo || '—'}</Insignia></Celda>
      <Celda etiqueta="Cuándo"><b>{fh(x.fecha)}</b><small className={PEQUENO}>{x.ip || 'sin IP'}</small></Celda>
      <CeldaAcciones><BotonIcono icono="eye" etiqueta="Ver el detalle" onClick={() => ver(x.id)} /></CeldaAcciones>
    </FilaKit>
  );
}

export function TablaBitacora({ d, ver, persona, ir }: { d: DatosBitacora; ver: (id: number) => void; persona: (uid: number) => void; ir: (p: number) => void }) {
  if (!d.items.length) return <Vacio icono="search-x" titulo="Nada en este rango" detalle="Cambia las fechas o quita algún filtro." />;
  const desde = (d.page - 1) * 25 + 1;
  return (
    <Tabla etiqueta="Bitácora" cols={COLS} cabeceras={['Qué pasó', 'Persona', 'Módulo', 'Cuándo']}
      paginacion={<Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={desde} hasta={desde + d.items.length - 1} onIr={ir} />}>
      {d.items.map((x) => <Fila key={x.id} x={x} ver={ver} persona={persona} />)}
    </Tabla>
  );
}
