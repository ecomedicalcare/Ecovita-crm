import { useRef, useState } from 'react';
import type { EstudioPacs } from '@ecovita/shared';
import { Boton, Icono, toast } from '@/kit';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { DatoPacs, SeccionPacs, TIPO_ARCHIVO } from '../comun/Bloques';
import { subirConProgreso } from '@/lib/api';
import { refrescar } from '../api';
import { ZonaDrop } from './ZonaDrop';
import { Captura } from './captura/Captura';

/**
 * Cargar imágenes del estudio (CKFX.Upload · RONDA 20): arrastrar o elegir varios archivos (JPG, PNG, GIF, WEBP o PDF,
 * 25 MB c/u). Cada uno va en su propia petición con progreso real, cancelar y un reintento si se corta la conexión;
 * dos a la vez. Al terminar se avisa y la pantalla se actualiza (la primera imagen pasa el estudio a «En proceso»).
 */
interface Item { k: number; nombre: string; bytes: number; p: number; estado: 'cola' | 'sube' | 'ok' | 'error'; error?: string; ctl: AbortController }
const peso = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1).replace('.0', '')} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const MAX = 25 * 1024 * 1024, OK = /\.(jpe?g|png|gif|webp|pdf)$/i, A_LA_VEZ = 2;
let sec = 0;

export function Subida({ e, alTerminar }: { e: EstudioPacs; alTerminar: () => void }) {
  const [items, setItems] = useState<Item[]>([]);
  const [captura, setCaptura] = useState(false); // pacs-d5a: desde la salida de video del equipo
  const cola = useRef<{ it: Item; f: File }[]>([]), activos = useRef(0), oks = useRef(0);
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
      else if (f.size > MAX) { it.estado = 'error'; it.error = 'Pesa más de 25 MB: redúcela o expórtala más liviana desde el equipo.'; }
      else cola.current.push({ it, f });
      nuevos.push(it);
    }
    setItems((l) => [...l.filter((x) => x.estado === 'sube' || x.estado === 'cola'), ...nuevos]);
    siguiente();
  };
  return (
    <SeccionPacs titulo="Cargar imágenes del estudio" icono="image-up"
      extra={<Boton variante="ghost" tamano="sm" icono="monitor" onClick={() => setCaptura(true)} title="Con una capturadora USB conectada a la salida de video del equipo">Capturar desde el equipo</Boton>}>
      <ZonaDrop alSoltar={agregar} titulo="Arrastra aquí las imágenes del estudio" sub="JPG, PNG, GIF, WEBP o PDF hasta 25 MB cada una" />
      {items.length > 0 && <ul className="ckfx-fl">{items.map((it) => { const ext = (it.nombre.split('.').pop() ?? '').toLowerCase(), va = it.estado === 'sube' || it.estado === 'cola'; return (
        <li key={it.k} className={cn('ckfx-fr', it.estado === 'ok' && 'is-ok', it.estado === 'error' && 'is-err')}>
          <span className={cn('ckfx-ft', TIPO_ARCHIVO[ext])}>{ext.toUpperCase().slice(0, 4) || '—'}</span>
          <div className="ckfx-fn"><b className="text-foreground">{it.nombre}</b><span className="ckfx-fn__i">{it.error ?? (it.estado === 'ok' ? 'Subida' : it.estado === 'cola' ? 'En espera…' : `${Math.round(it.p * 100)} % · ${peso(it.bytes)}`)}</span>
            {va && <Progress value={Math.round(it.p * 100)} className="mt-2 h-1.5" aria-label={`Subiendo ${it.nombre}`} />}</div>
          {va ? <button type="button" className="ckfx-x" aria-label={`Cancelar ${it.nombre}`} title="Cancelar"
            onClick={() => { it.ctl.abort(); cola.current = cola.current.filter((x) => x.it.k !== it.k); poner(it.k, { estado: 'error', error: 'Cancelada' }); }}><Icono n="x" /></button>
            : <Icono n={it.estado === 'ok' ? 'circle-check' : 'circle-x'} className={cn('mr-1 size-5', it.estado === 'ok' ? 'text-ok-texto' : 'text-destructive-texto')} />}
        </li>); })}</ul>}
      <dl className="m-0 grid grid-cols-2 gap-4">
        <DatoPacs t="Región anatómica">{e.region || '—'}</DatoPacs>
        <DatoPacs t="Equipo utilizado">{e.equipo || '—'}</DatoPacs>
        <DatoPacs t="Notas del técnico" ancho largo>{e.notas_tecnico || 'Sin notas de preparación u observaciones técnicas.'}</DatoPacs>
      </dl>
      <p className="m-0 flex items-start gap-2 text-sm text-muted-foreground [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:flex-none"><Icono n="info" /> Sube las imágenes en orden de adquisición. Se recomienda JPG o PNG de buena resolución; el PDF sirve para informes escaneados.</p>
      <Captura estudioId={e.id} abierto={captura} onCerrar={(c) => { setCaptura(false); if (c) alTerminar(); }} />
    </SeccionPacs>
  );
}
