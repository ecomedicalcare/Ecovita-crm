import { useRef, useState } from 'react';
import type { EstudioPacs } from '@ecovita/shared';
import { Icono, toast } from '@/kit';
import { subirConProgreso } from '@/lib/api';
import { refrescar } from '../api';

/**
 * Cargar imágenes del estudio (CKFX.Upload · RONDA 20): arrastrar o elegir varios archivos (JPG, PNG, GIF, WEBP o PDF,
 * 25 MB c/u). Cada uno va en su propia petición con progreso real, cancelar y un reintento si se corta la conexión;
 * dos a la vez. Al terminar se avisa y la pantalla se actualiza (la primera imagen pasa el estudio a «En proceso»).
 */
interface Item { k: number; nombre: string; bytes: number; p: number; estado: 'cola' | 'sube' | 'ok' | 'error'; error?: string; ctl: AbortController }
const MAX = 25 * 1024 * 1024, OK = /\.(jpe?g|png|gif|webp|pdf)$/i, A_LA_VEZ = 2;
let sec = 0;

export function Subida({ e, alTerminar }: { e: EstudioPacs; alTerminar: () => void }) {
  const [items, setItems] = useState<Item[]>([]), [sobre, setSobre] = useState(false);
  const input = useRef<HTMLInputElement>(null), cola = useRef<{ it: Item; f: File }[]>([]), activos = useRef(0), oks = useRef(0);
  const poner = (k: number, c: Partial<Item>) => setItems((l) => l.map((x) => (x.k === k ? { ...x, ...c } : x)));
  const siguiente = () => {
    while (activos.current < A_LA_VEZ && cola.current.length) { const t = cola.current.shift()!; activos.current++; void enviar(t.it, t.f, 0); }
    if (!activos.current && !cola.current.length && oks.current) {
      toast('ok', oks.current === 1 ? 'Imagen subida' : `${oks.current} imágenes subidas`); oks.current = 0; refrescar(); alTerminar();
    }
  };
  const enviar = async (it: Item, f: File, intento: number) => {
    poner(it.k, { estado: 'sube' });
    const fd = new FormData(); fd.append('estudio_id', String(e.id)); fd.append('imagen', f);
    try {
      await subirConProgreso('/api/pacs/subir', fd, (p) => poner(it.k, { p }), it.ctl.signal);
      poner(it.k, { estado: 'ok', p: 1 }); oks.current++;
    } catch (x) {
      const m = (x as Error).message;
      if (intento === 0 && !it.ctl.signal.aborted && /conexión/.test(m)) { await new Promise((r) => setTimeout(r, 1500)); return enviar(it, f, 1); }
      poner(it.k, { estado: 'error', error: m });
    }
    activos.current--; siguiente();
  };
  const agregar = (lista: FileList | File[]) => {
    const nuevos: Item[] = [];
    for (const f of Array.from(lista)) {
      const it: Item = { k: ++sec, nombre: f.name, bytes: f.size, p: 0, estado: 'cola', ctl: new AbortController() };
      if (!OK.test(f.name)) { it.estado = 'error'; it.error = 'Tipo no permitido (JPG, PNG, GIF, WEBP o PDF).'; }
      else if (f.size > MAX) { it.estado = 'error'; it.error = 'Pasa de 25 MB.'; }
      else cola.current.push({ it, f });
      nuevos.push(it);
    }
    setItems((l) => [...l.filter((x) => x.estado === 'sube' || x.estado === 'cola'), ...nuevos]);
    siguiente();
  };
  const soltar = (ev: React.DragEvent) => { ev.preventDefault(); setSobre(false); if (ev.dataTransfer.files.length) agregar(ev.dataTransfer.files); };
  return (
    <section className="ck-card px-sec">
      <h2 className="px-sec__t"><Icono n="image-up" /> Cargar imágenes del estudio</h2>
      <div className={`px-drop${sobre ? ' is-sobre' : ''}`} role="button" tabIndex={0} aria-label="Subir imágenes del estudio"
        onClick={() => input.current?.click()} onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); input.current?.click(); } }}
        onDragOver={(ev) => { ev.preventDefault(); setSobre(true); }} onDragLeave={() => setSobre(false)} onDrop={soltar}>
        <Icono n="cloud-upload" /><b>Arrastra aquí las imágenes</b><span>o toca para elegirlas · JPG, PNG, GIF, WEBP o PDF · 25 MB c/u</span>
        <input ref={input} type="file" multiple accept="image/jpeg,image/png,image/gif,image/webp,application/pdf" hidden onChange={(ev) => { if (ev.target.files) agregar(ev.target.files); ev.target.value = ''; }} />
      </div>
      {items.length > 0 && <ul className="px-files">{items.map((it) => (
        <li key={it.k} className={`px-file is-${it.estado}`}>
          <Icono n={it.estado === 'ok' ? 'circle-check' : it.estado === 'error' ? 'circle-x' : /\.pdf$/i.test(it.nombre) ? 'file-text' : 'image'} />
          <div><b>{it.nombre}</b><small>{it.error ?? (it.estado === 'ok' ? 'Subida' : it.estado === 'cola' ? 'En espera…' : `${Math.round(it.p * 100)} %`)}</small>
            {(it.estado === 'sube' || it.estado === 'cola') && <span className="ck-bar"><i style={{ width: `${Math.round(it.p * 100)}%` }} /></span>}</div>
          {(it.estado === 'sube' || it.estado === 'cola') && <button type="button" className="ck-iconbtn" aria-label={`Cancelar ${it.nombre}`} title="Cancelar"
            onClick={() => { it.ctl.abort(); cola.current = cola.current.filter((x) => x.it.k !== it.k); poner(it.k, { estado: 'error', error: 'Cancelada' }); }}><Icono n="x" /></button>}
        </li>))}</ul>}
      <div className="ck-kvgrid px-mt">
        <div className="ck-kv"><span>Región anatómica</span><b>{e.region || '—'}</b></div>
        <div className="ck-kv"><span>Equipo utilizado</span><b>{e.equipo || '—'}</b></div>
        <div className="ck-kv ck-kv--wide"><span>Notas del técnico</span><b className="px-pre">{e.notas_tecnico || 'Sin notas de preparación u observaciones técnicas.'}</b></div>
      </div>
      <p className="ck-hint px-mt"><Icono n="info" /> Sube las imágenes en orden de adquisición. Se recomienda JPG o PNG de buena resolución; el PDF sirve para informes escaneados.</p>
    </section>
  );
}
