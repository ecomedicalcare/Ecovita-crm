import { useEffect, useState } from 'react';
import { SECCIONES_INFORME, type ArchivoPacs, type EstudioPacs, type VersionInformePacs } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Modal, fechaHora, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { DatoPacs, SeccionPacs } from '../comun/Bloques';
import { LISTA, TITULO_HTML } from '../comun/clases';
import { apiBlob } from '@/lib/api';
import * as api from '../api';
import { ImagenPrivada } from '../comun/piezas';
import { useImagen } from '../estudio/visor/imagenes';
import { imprimirLamina } from '../estudio/collage/imprimir';

/**
 * Lateral del informe: imágenes del estudio (ampliar con flechas, abrir el visor en otra ventana con Alt+V e imprimir
 * los collages sin membrete), notas del estudio y versiones firmadas (cada una con su motivo de corrección).
 */
const MINI = 'block aspect-square w-full cursor-pointer overflow-hidden rounded-md border border-border bg-visor p-0 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&_img]:size-full [&_img]:object-cover';
const VERSION = 'flex w-full cursor-pointer items-center gap-2 rounded-md border border-border bg-transparent p-2 text-left text-foreground outline-none hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:min-h-12';
const vacio = (h: string) => !h || h.replace(/<[^>]*>/g, '').trim() === '';
export const abrirVisor = (id: number) => window.open(api.rutas.ver(id), `pxVisor${id}`, 'popup,width=1280,height=860');

function Ampliada({ imgs, i, setI }: { imgs: ArchivoPacs[]; i: number; setI: (n: number | null) => void }) {
  const a = imgs[i] as ArchivoPacs, u = useImagen(a.id), mover = (d: number) => setI((i + d + imgs.length) % imgs.length);
  useEffect(() => { const t = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') mover(1); if (e.key === 'ArrowLeft') mover(-1); }; window.addEventListener('keydown', t); return () => window.removeEventListener('keydown', t); });
  return (
    <Modal abierto onCerrar={() => setI(null)} titulo={a.es_collage ? 'Collage de imágenes' : a.anotacion && !a.anotacion.startsWith('{') ? a.anotacion : a.nombre} subtitulo={`${i + 1} de ${imgs.length}`} icono="image" tamano="xl">
      <div className="flex items-center gap-2">
        {imgs.length > 1 ? <BotonIcono icono="chevron-left" etiqueta="Anterior" onClick={() => mover(-1)} /> : <span />}
        <figure className="m-0 grid min-h-80 min-w-0 flex-1 place-items-center overflow-hidden rounded-md bg-visor text-visor-tenue">{u && u !== 'error' ? <img src={u} alt="" className="max-h-96 max-w-full sm:max-h-160 object-contain" /> : <Icono n={u === 'error' ? 'image-off' : 'loader'} />}</figure>
        {imgs.length > 1 ? <BotonIcono icono="chevron-right" etiqueta="Siguiente" onClick={() => mover(1)} /> : <span />}
      </div>
    </Modal>
  );
}

export function Imagenes({ e }: { e: EstudioPacs }) {
  const imgs = e.archivos.filter((a) => a.es_imagen), [i, setI] = useState<number | null>(null);
  useEffect(() => { const t = (ev: KeyboardEvent) => { if (ev.altKey && ev.key.toLowerCase() === 'v' && imgs.length) { ev.preventDefault(); abrirVisor(e.id); } }; window.addEventListener('keydown', t); return () => window.removeEventListener('keydown', t); }, [e.id, imgs.length]);
  const imprimir = async (a: ArchivoPacs) => { try { const b = await apiBlob(api.urlArchivo(a.id, 'ver')), x = URL.createObjectURL(b); imprimirLamina(x, null, a.ancho ?? 0, a.alto ?? 0); window.setTimeout(() => URL.revokeObjectURL(x), 60_000); } catch (er) { toast('error', (er as Error).message); } };
  return (
    <SeccionPacs icono="images" titulo={<>Imágenes <Insignia tono="neutro">{imgs.length}</Insignia></>}
      extra={imgs.length > 0 && <Boton variante="ghost" tamano="sm" icono="app-window" title="Abrir visor en ventana (Alt+V)" aria-keyshortcuts="Alt+V" onClick={() => abrirVisor(e.id)}>Abrir visor</Boton>}>
      {imgs.length ? <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-3">{imgs.map((a, n) => <div key={a.id} className="relative">
        <button type="button" className={cn(MINI, a.es_collage && 'ring-2 ring-primary/60')} title={a.es_collage ? 'Collage de imágenes' : a.nombre} onClick={() => setI(n)}><ImagenPrivada id={a.id} /></button>
        {a.es_collage && <button type="button" className="absolute right-1 bottom-1 grid size-7 cursor-pointer place-items-center rounded-sm border-0 bg-visor-velo text-visor-texto outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-10 [&>svg]:size-4" title="Imprimir collage (sin membrete)" aria-label="Imprimir collage sin membrete" onClick={() => void imprimir(a)}><Icono n="printer" /></button>}
      </div>)}</div> : <p className="m-0 text-sm text-muted-foreground">Este estudio todavía no tiene imágenes. Súbelas en el visor del estudio.</p>}
      {i !== null && imgs[i] && <Ampliada imgs={imgs} i={i} setI={setI} />}
    </SeccionPacs>
  );
}

export function Notas({ e }: { e: EstudioPacs }) {
  if (!e.region && !e.notas_tecnico) return null;
  return (
    <SeccionPacs icono="notebook-text" titulo="Notas del estudio">
      <dl className="m-0 grid grid-cols-2 gap-4">
        {e.region && <DatoPacs t="Región anatómica" ancho>{e.region}</DatoPacs>}
        {e.notas_tecnico && <DatoPacs t="Notas del técnico" ancho largo>{e.notas_tecnico}</DatoPacs>}
      </dl>
    </SeccionPacs>
  );
}

export function Versiones({ lista }: { lista: VersionInformePacs[] }) {
  const [v, setV] = useState<VersionInformePacs | null>(null);
  return (
    <SeccionPacs icono="git-branch" titulo="Versiones firmadas">
      {lista.length ? <ol className={LISTA}>{lista.map((x) => <li key={x.id}><button type="button" className={VERSION} onClick={() => setV(x)}>
        <span className="grid size-9 place-items-center rounded-md bg-muted text-xs font-bold text-foreground">v{x.version}</span>
        <span className="grid min-w-0 flex-1 gap-1"><b className="text-sm">{fechaHora(x.firmado)}</b><small className="text-xs break-words text-muted-foreground">{x.firmante}</small>{x.motivo && <small className="text-xs break-words text-muted-foreground italic">{x.motivo}</small>}</span>
        <Icono n="chevron-right" className="size-4 text-muted-foreground" /></button></li>)}</ol>
        : <p className="m-0 text-sm text-muted-foreground">Aún no hay versiones firmadas.</p>}
      <Modal abierto={!!v} onCerrar={() => setV(null)} titulo={`Versión ${v?.version ?? ''}`} subtitulo={v ? `Firmada el ${fechaHora(v.firmado)} · ${v.firmante}` : ''} icono="git-branch" tamano="lg">
        {v && <div className="grid gap-4">
          {v.motivo && <Aviso tono="info" icono="message-square-quote"><b>Motivo de la corrección:</b> {v.motivo}</Aviso>}
          {SECCIONES_INFORME.map((s) => <section key={s.k} className="grid gap-2"><h3 className={TITULO_HTML}>{s.t}</h3>{vacio(v[s.k]) ? <span className="text-muted-foreground">—</span> : <div className="html-informe" dangerouslySetInnerHTML={{ __html: v[s.k] }} />}</section>)}
        </div>}
      </Modal>
    </SeccionPacs>
  );
}
