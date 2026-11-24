import { useRef, useState } from 'react';
import { FONDOS_PZ } from '@ecovita/shared';
import { Icono, toast } from '@/kit';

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
    <div className="pz-fondo">
      <span className="pz-fondo__t"><Icono n="image" /> {titulo} {valor && <button type="button" className="pz-link" onClick={() => { onCambiar(''); setUrl(''); }}>Quitar</button>}</span>
      <div className="pz-fondo__acc">
        <button type="button" className="pz-btn is-punteado" onClick={() => ref.current?.click()}><Icono n="upload" /> Subir imagen</button>
        <button type="button" className={`pz-btn${tema ? ' is-on' : ''}`} onClick={() => setTema(!tema)}><Icono n="layout-grid" /> Seleccionar de imágenes del tema</button>
        <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { onCambiar(await achicar(f)); } catch (x) { toast('error', (x as Error).message); } }} />
      </div>
      {tema && <div className="pz-fondo__temas">{FONDOS_PZ.map(([k, t, css]) => (
        <button key={k} type="button" className={`pz-fondo__tema${valor === `tema:${k}` ? ' is-on' : ''}`} style={{ background: `${css}, var(--ck-card)` }} onClick={() => onCambiar(`tema:${k}`)}><span>{t}</span></button>))}</div>}
      <div className="pz-fondo__url"><input className="pz-color__t" type="url" value={url} placeholder="O pegar URL de imagen (https://…)" onChange={(e) => setUrl(e.target.value)} />
        <button type="button" className="pz-btn is-prim" disabled={!/^https:\/\/\S+/.test(url)} onClick={() => onCambiar(url.trim())}>Aplicar</button></div>
      {valor && <span className="pz-fondo__ya" style={{ background: valor.startsWith('tema:') ? `${FONDOS_PZ.find(([k]) => `tema:${k}` === valor)?.[2]}, var(--ck-card)` : `url("${valor}") center / cover` }} aria-label="Fondo elegido" />}
    </div>
  );
}
