import { useEffect, useState } from 'react';
import { SECCIONES_INFORME, type ArchivoPacs, type EstudioPacs, type VersionInformePacs } from '@ecovita/shared';
import { Boton, Icono, Modal, fechaHora, toast } from '@/kit';
import { apiBlob } from '@/lib/api';
import * as api from '../api';
import { ImagenPrivada } from '../comun/piezas';
import { useImagen } from '../estudio/visor/imagenes';
import { imprimirLamina } from '../estudio/collage/imprimir';

/**
 * Lateral del informe: imágenes del estudio (ampliar con flechas, abrir el visor en otra ventana con Alt+V e imprimir
 * los collages sin membrete), notas del estudio y versiones firmadas (cada una con su motivo de corrección).
 */
const vacio = (h: string) => !h || h.replace(/<[^>]*>/g, '').trim() === '';
export const abrirVisor = (id: number) => window.open(api.rutas.ver(id), `pxVisor${id}`, 'popup,width=1280,height=860');

function Ampliada({ imgs, i, setI }: { imgs: ArchivoPacs[]; i: number; setI: (n: number | null) => void }) {
  const a = imgs[i] as ArchivoPacs, u = useImagen(a.id), mover = (d: number) => setI((i + d + imgs.length) % imgs.length);
  useEffect(() => { const t = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') mover(1); if (e.key === 'ArrowLeft') mover(-1); }; window.addEventListener('keydown', t); return () => window.removeEventListener('keydown', t); });
  return (
    <Modal abierto onCerrar={() => setI(null)} titulo={a.es_collage ? 'Collage de imágenes' : a.anotacion && !a.anotacion.startsWith('{') ? a.anotacion : a.nombre} subtitulo={`${i + 1} de ${imgs.length}`} icono="image" tamano="xl">
      <div className="px-amp">
        {imgs.length > 1 && <button type="button" className="ck-iconbtn px-amp__nav" aria-label="Anterior" onClick={() => mover(-1)}><Icono n="chevron-left" /></button>}
        <figure className="px-amp__fig">{u && u !== 'error' ? <img src={u} alt="" /> : <Icono n={u === 'error' ? 'image-off' : 'loader'} />}</figure>
        {imgs.length > 1 && <button type="button" className="ck-iconbtn px-amp__nav" aria-label="Siguiente" onClick={() => mover(1)}><Icono n="chevron-right" /></button>}
      </div>
    </Modal>
  );
}

export function Imagenes({ e }: { e: EstudioPacs }) {
  const imgs = e.archivos.filter((a) => a.es_imagen), [i, setI] = useState<number | null>(null);
  useEffect(() => { const t = (ev: KeyboardEvent) => { if (ev.altKey && ev.key.toLowerCase() === 'v' && imgs.length) { ev.preventDefault(); abrirVisor(e.id); } }; window.addEventListener('keydown', t); return () => window.removeEventListener('keydown', t); }, [e.id, imgs.length]);
  const imprimir = async (a: ArchivoPacs) => { try { const b = await apiBlob(api.urlArchivo(a.id, 'ver')), x = URL.createObjectURL(b); imprimirLamina(x, null, a.ancho ?? 0, a.alto ?? 0); window.setTimeout(() => URL.revokeObjectURL(x), 60_000); } catch (er) { toast('error', (er as Error).message); } };
  return (
    <section className="ck-card px-sec">
      <h2 className="px-sec__t"><Icono n="images" /> Imágenes <b className="px-count">{imgs.length}</b>
        {imgs.length > 0 && <Boton variante="ghost" tamano="sm" icono="app-window" className="px-ml" title="Abrir visor en ventana (Alt+V)" aria-keyshortcuts="Alt+V" onClick={() => abrirVisor(e.id)}>Abrir visor</Boton>}</h2>
      {imgs.length ? <div className="px-mini-thumbs">{imgs.map((a, n) => <div key={a.id} className={`px-mth${a.es_collage ? ' px-mth--collage' : ''}`}>
        <button type="button" className="px-mini-thumb" title={a.es_collage ? 'Collage de imágenes' : a.nombre} onClick={() => setI(n)}><ImagenPrivada id={a.id} /></button>
        {a.es_collage && <button type="button" className="px-mth__imp" title="Imprimir collage (sin membrete)" aria-label="Imprimir collage sin membrete" onClick={() => void imprimir(a)}><Icono n="printer" /></button>}
      </div>)}</div> : <p className="ck-muted px-inf-vacio">Este estudio todavía no tiene imágenes. Súbelas en el visor del estudio.</p>}
      {i !== null && imgs[i] && <Ampliada imgs={imgs} i={i} setI={setI} />}
    </section>
  );
}

export function Notas({ e }: { e: EstudioPacs }) {
  if (!e.region && !e.notas_tecnico) return null;
  return (
    <section className="ck-card px-sec">
      <h2 className="px-sec__t"><Icono n="notebook-text" /> Notas del estudio</h2>
      <div className="ck-kvgrid">
        {e.region && <div className="ck-kv ck-kv--wide"><span>Región anatómica</span><b>{e.region}</b></div>}
        {e.notas_tecnico && <div className="ck-kv ck-kv--wide"><span>Notas del técnico</span><b className="px-pre">{e.notas_tecnico}</b></div>}
      </div>
    </section>
  );
}

export function Versiones({ lista }: { lista: VersionInformePacs[] }) {
  const [v, setV] = useState<VersionInformePacs | null>(null);
  return (
    <section className="ck-card px-sec">
      <h2 className="px-sec__t"><Icono n="git-branch" /> Versiones firmadas</h2>
      {lista.length ? <ol className="px-versions">{lista.map((x) => <li key={x.id}><button type="button" className="px-version" onClick={() => setV(x)}>
        <span className="px-version__n">v{x.version}</span><span><b>{fechaHora(x.firmado)}</b><small>{x.firmante}</small>{x.motivo && <small className="px-version__mot">{x.motivo}</small>}</span><Icono n="chevron-right" /></button></li>)}</ol>
        : <p className="ck-muted">Aún no hay versiones firmadas.</p>}
      <Modal abierto={!!v} onCerrar={() => setV(null)} titulo={`Versión ${v?.version ?? ''}`} subtitulo={v ? `Firmada el ${fechaHora(v.firmado)} · ${v.firmante}` : ''} icono="git-branch" tamano="lg">
        {v && <div className="px-verbody">
          {v.motivo && <p className="px-verbody__mot"><Icono n="message-square-quote" /> <b>Motivo de la corrección:</b> {v.motivo}</p>}
          {SECCIONES_INFORME.map((s) => <section key={s.k} className="px-verbody__s"><h5>{s.t}</h5>{vacio(v[s.k]) ? <span className="ck-muted">—</span> : <div className="px-html" dangerouslySetInnerHTML={{ __html: v[s.k] }} />}</section>)}
        </div>}
      </Modal>
    </section>
  );
}
