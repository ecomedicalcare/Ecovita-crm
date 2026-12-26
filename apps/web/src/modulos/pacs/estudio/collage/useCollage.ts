import { useEffect, useMemo, useState } from 'react';
import { toast } from '@/kit';
import type { ArchivoPacs, EstudioPacs } from '@ecovita/shared';
import { LADO_PACS, MODALIDAD_PACS } from '@ecovita/shared';
import { fecha, fechaHora } from '@/kit';
import { urlLocal } from '../visor/imagenes';
import { CELDA0, leerReceta, limpiarCelda, recetaInicio, type Celda, type LibreItem, type Receta } from './motor/tipos';
import { dims, disposicion, paginas, type Imgs, type Info } from './motor/lamina';
import { completar, desdeDisposicion } from './motor/libre';

/**
 * Estado del editor de collage: receta, selección ordenada, página, imágenes en memoria (las originales a su
 * resolución real, por la API con sesión) y la información para los textos. Arranca con hasta 4 imágenes elegidas.
 */
const cargarImg = (url: string) => new Promise<HTMLImageElement>((ok, mal) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = mal; i.src = url; });

export function useCollage(e: EstudioPacs, inicial: { receta: Partial<Receta> | null; archivoId: number | null } | null) {
  const fuentes = useMemo(() => e.archivos.filter((a) => a.es_imagen && !a.es_collage), [e.archivos]);
  const [r, setR] = useState<Receta>(() => {
    const x = inicial?.receta ? leerReceta(inicial.receta as Partial<Receta> & Record<string, unknown>) : recetaInicio(e.collage_inicio);
    if (!inicial?.receta) x.imagenes = fuentes.slice(0, 4).map((a) => a.id);
    x.imagenes = x.imagenes.filter((id) => fuentes.some((a) => a.id === id));
    return x;
  });
  const [pag, setPag] = useState(0), [imgs, setImgs] = useState<Imgs>(new Map()), [fallan, setFallan] = useState<number[]>([]);
  useEffect(() => { // carga las imágenes elegidas que falten (a su tamaño real)
    let vivo = true;
    for (const id of r.imagenes) if (!imgs.has(id) && !fallan.includes(id))
      void urlLocal(id).then(cargarImg).then((i) => vivo && setImgs((m) => new Map(m).set(id, i)), () => vivo && setFallan((f) => [...f, id]));
    return () => { vivo = false; };
  }, [r.imagenes]); // eslint-disable-line react-hooks/exhaustive-deps
  const pags = paginas(r, r.imagenes), p = Math.min(pag, pags.length - 1);
  const poner = (c: Partial<Receta>) => setR((x) => ({ ...x, ...c }));
  const celda = (id: number, c: Partial<Celda>) => setR((x) => ({ ...x, celdas: { ...x.celdas, [String(id)]: limpiarCelda({ ...(x.celdas[String(id)] ?? {}), ...c }) } }));
  const alternar = (id: number) => setR((x) => ({ ...x, imagenes: x.imagenes.includes(id) ? x.imagenes.filter((y) => y !== id) : [...x.imagenes, id] }));
  const mover = (id: number, a: number) => setR((x) => { const l = x.imagenes.filter((y) => y !== id); l.splice(Math.max(0, Math.min(l.length, a)), 0, id); return { ...x, imagenes: l }; });
  const intercambiar = (a: number, b: number) => setR((x) => { const l = [...x.imagenes], i = l.indexOf(a), j = l.indexOf(b); if (i < 0 || j < 0) return x; [l[i], l[j]] = [l[j]!, l[i]!]; return { ...x, imagenes: l }; });
  const reemplazar = (viejo: number, nuevo: number) => setR((x) => ({ ...x, imagenes: x.imagenes.includes(nuevo) ? x.imagenes : x.imagenes.map((y) => (y === viejo ? nuevo : y)) }));
  const nombre = (a: ArchivoPacs) => (a.anotacion && !a.anotacion.startsWith('{') ? a.anotacion : a.nombre.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_-]+/g, ' '));
  const info: Info = useMemo(() => ({ numero: e.numero, modalidad: `${e.modalidad} · ${MODALIDAD_PACS[e.modalidad]?.l ?? ''}`, tipo: e.lado ? `${e.tipo} · lado ${LADO_PACS[e.lado].l.toLowerCase()}` : e.tipo, // pacs-m1: el lado también en la hoja
    lado: e.lado ? LADO_PACS[e.lado].l : '', nombres: new Map(fuentes.map((a) => [a.id, nombre(a)])), fechas: new Map(fuentes.map((a) => [a.id, fechaHora(e.realizado ?? e.solicitado)])),
    dias: new Map(fuentes.map((a) => [a.id, fecha(e.realizado ?? e.solicitado)])) }), [e, fuentes]); // pl-pacs2: el rótulo lleva solo la fecha
  const restablecer = () => setR((x) => ({ ...recetaInicio(e.collage_inicio), imagenes: x.imagenes })); // pl-pacs2: vuelve a los valores de inicio
  /* Layout libre (pacs-2c): se entra con la disposición que se ve ahora (nada se mueve) y se vuelve al estilo de antes */
  const ar = (id: number) => { const i = imgs.get(id), rot = (r.celdas[String(id)] ?? CELDA0).rot, a = i && i.width && i.height ? i.width / i.height : 4 / 3; return rot % 180 ? 1 / a : a; };
  const entrarLibre = () => {
    if (r.estilo === 'libre') return;
    if (pags.length > 1) { toast('warn', `El diseño libre usa una sola hoja: deja 16 imágenes o menos (hay ${r.imagenes.length}).`); return; }
    const { W, H } = dims(r), d = disposicion(r, r.imagenes, imgs, W, H, info, 0);
    setR((x) => ({ ...x, estilo: 'libre', estiloPrevio: x.estilo === 'libre' ? x.estiloPrevio : x.estilo, libre: completar(desdeDisposicion(d, W, H, x.ajuste === 'rellenar'), x.imagenes, ar, W, H) }));
  };
  const salirLibre = () => setR((x) => ({ ...x, estilo: x.estiloPrevio ?? 'cuadricula', libre: null }));
  const ponerLibre = (l: LibreItem[]) => setR((x) => ({ ...x, libre: l }));
  useEffect(() => { // en el Layout libre, las imágenes que se agregan entran al centro y las que se quitan salen
    if (r.estilo !== 'libre' || !r.libre) return;
    const ids = r.imagenes.filter((id) => imgs.has(id)), { W, H } = dims(r), n = completar(r.libre, ids, ar, W, H);
    if (n.length !== r.libre.length || n.some((x, i) => x.id !== r.libre![i]?.id)) setR((x) => ({ ...x, libre: n }));
  }, [r.imagenes, imgs, r.estilo]); // eslint-disable-line react-hooks/exhaustive-deps
  return { r, poner, celda, alternar, mover, intercambiar, reemplazar, restablecer, ar, entrarLibre, salirLibre, ponerLibre, fuentes, imgs, fallan, pags, pag: p, setPag, info, archivoId: inicial?.archivoId ?? null };
}
export type Collage = ReturnType<typeof useCollage>;
