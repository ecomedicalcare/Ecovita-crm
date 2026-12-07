import { useRef, useState } from 'react';
import { FONDOS_PZ } from '@ecovita/shared';
import { Boton, Icono, toast } from '@/kit';
import { Input } from '@/components/ui/input';
import { ELEGIDA } from './piezas';

/** Imagen de fondo del ejemplo: «Subir imagen», «Seleccionar de imágenes del tema» o «pegar URL» + Aplicar. */
async function achicar(f: File): Promise<string> {
  if (!/^image\/(jpeg|png|webp)$/.test(f.type)) throw new Error('Elige una imagen JPG, PNG o WEBP.');
  const bm = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(bm.width, bm.height)), c = document.createElement('canvas');
  c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k); c.getContext('2d')!.drawImage(bm, 0, 0, c.width, c.height); bm.close();
  for (const q of [0.82, 0.7, 0.55, 0.42]) { const u = c.toDataURL('image/jpeg', q); if (u.length < 600_000) return u; }
  throw new Error('La imagen es demasiado pesada aun achicada; prueba con otra.');
}

export function Fondo({ titulo, valor, onCambiar }: { titulo: string; valor: string; onCambiar: (v: string) => void }) {
  const [url, setUrl] = useState(valor.startsWith('https://') ? valor : ''), [tema, setTema] = useState(false), ref = useRef<HTMLInputElement>(null);
  return (
    <div className="mt-4 flex flex-col gap-2 border-t border-border border-dashed pt-3.5">
      <span className="inline-flex flex-wrap items-center gap-1.5 text-sm font-bold"><Icono n="image" /> {titulo} {valor && <Boton variante="ghost" tamano="sm" onClick={() => { onCambiar(''); setUrl(''); }}>Quitar</Boton>}</span>
      <div className="flex flex-wrap gap-2">
        <Boton variante="soft" onClick={() => ref.current?.click()}><Icono n="upload" /> Subir imagen</Boton>
        <Boton variante="soft" presionado={tema} onClick={() => setTema(!tema)}><Icono n="layout-grid" /> Seleccionar de imágenes del tema</Boton>
        <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { onCambiar(await achicar(f)); } catch (x) { toast('error', (x as Error).message); } }} />
      </div>
      {tema && <div className="grid grid-cols-opciones gap-2">{FONDOS_PZ.map(([k, t, css]) => (
        <button key={k} type="button" aria-pressed={valor === `tema:${k}`} className={`flex h-16 cursor-pointer items-end rounded-xl border-2 border-border p-1.5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ${ELEGIDA}`} style={{ background: `${css}, var(--ck-card)` }} onClick={() => onCambiar(`tema:${k}`)}><span className="rounded-full bg-card px-1.5 py-0.5 text-2xs font-extrabold text-foreground">{t}</span></button>))}</div>}
      <div className="flex flex-wrap gap-2"><Input type="url" className="h-10 flex-1 basis-64" aria-label={`${titulo}: URL de la imagen`} value={url} placeholder="O pegar URL de imagen (https://…)" onChange={(e) => setUrl(e.target.value)} />
        <Boton variante="primary" disabled={!/^https:\/\/\S+/.test(url)} onClick={() => onCambiar(url.trim())}>Aplicar</Boton></div>
      {valor && <span className="h-13 rounded-lg border border-border" style={{ background: valor.startsWith('tema:') ? `${FONDOS_PZ.find(([k]) => `tema:${k}` === valor)?.[2]}, var(--ck-card)` : `url("${valor}") center / cover` }} aria-label="Fondo elegido" />}
    </div>
  );
}
