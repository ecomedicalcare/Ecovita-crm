import { Checkbox } from '@/components/ui/checkbox';
import { pesoPacs } from '@ecovita/shared';
import { Alternar, Boton, Icono, Interruptor } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { cn } from '@/lib/utils';
import { useImagen } from '../estudio/visor/imagenes';
import type { ImagenesEnvio as Estado } from './useImagenesEnvio';

/**
 * pacs-e1 (Carlos, 19-dic-2026): «Imágenes que acompañan el informe». Collages, todas las imágenes originales o solo el
 * informe; cada archivo con su miniatura y su casilla, el peso antes de enviar y, si pasa del tope del correo, la opción
 * de mandarlas por el enlace seguro (obligatoria para seguir). Con más de 10 archivos, la opción de un solo .zip.
 */
export function ImagenesEnvio({ s, maxMb }: { s: Estado; maxMb: number }) {
  const { modo, items, marcadas, plan, cuenta } = s, todasOn = marcadas.length === items.length;
  return (
    <section className="grid min-w-0 grid-cols-1 gap-4" aria-labelledby="pxeImgT">
      <div className="grid min-w-0 grid-cols-1 gap-2">
        <h3 id="pxeImgT" className="text-sm font-semibold">Imágenes que acompañan el informe</h3>
        <Alternar etiqueta="Imágenes que acompañan el informe" valor={modo} onCambiar={(v) => s.setModo(v as typeof modo)}
          opciones={[{ valor: 'collages', etiqueta: `Collages (${cuenta.collages})`, icono: 'layout-grid' },
            { valor: 'imagenes', etiqueta: `Todas las imágenes (${cuenta.imagenes})`, icono: 'images' },
            { valor: 'ninguna', etiqueta: 'Solo el informe', icono: 'file-text' }]} />
      </div>
      {modo === 'ninguna' ? <p className="m-0 text-sm text-muted-foreground">Va solo el PDF del informe. Las imágenes quedan en el enlace seguro del correo.</p>
        : !items.length ? <p className="m-0 text-sm text-muted-foreground">{modo === 'collages' ? 'Este informe no tiene collages guardados.' : 'Este informe no tiene imágenes JPG o PNG.'} Va solo el PDF.</p>
        : <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="m-0 text-sm" data-peso={plan.total}>
              <b>{marcadas.length}</b> de {items.length} · {pesoPacs(plan.imagenes)}
              <span className="text-muted-foreground"> · con los informes ≈ {pesoPacs(plan.total)} de {maxMb} MB</span>
            </p>
            <Boton variante="ghost" tamano="sm" icono={todasOn ? 'square' : 'square-check'} onClick={() => s.todas(!todasOn)}>{todasOn ? 'Quitar todas' : 'Marcar todas'}</Boton>
          </div>
          {!plan.cabe && <Aviso tono="aviso" titulo={`Pasa del tope del correo (${maxMb} MB)`}>
            Quita algunas o mándalas por el enlace seguro: el paciente las descarga a calidad original. Nada se recorta solo.</Aviso>}
          {marcadas.length > 0 && <Interruptor checked={s.porEnlace} onChange={(e) => s.setPorEnlace(e.target.checked)}
            etiqueta={<>Mandarlas por el enlace seguro <small className="text-muted-foreground">· no van adjuntas; el correo lleva el enlace</small></>} />}
          {plan.zip && !s.porEnlace && <Interruptor checked={s.zip} onChange={(e) => s.setZip(e.target.checked)}
            etiqueta={<>Juntarlas en un solo .zip <small className="text-muted-foreground">· {marcadas.length} archivos</small></>} />}
          <ul className="grid list-none grid-cols-3 gap-2 p-0 sm:grid-cols-4 md:grid-cols-6" aria-label="Archivos que se adjuntan">
            {items.map((a) => <Miniatura key={a.id} a={a} on={s.marcadas.some((m) => m.id === a.id)} cambiar={(si) => s.marcar(a.id, si)} />)}
          </ul>
        </>}
    </section>
  );
}

function Miniatura({ a, on, cambiar }: { a: { id: number; nombre: string; bytes: number; numero: string }; on: boolean; cambiar: (si: boolean) => void }) {
  const u = useImagen(a.id);
  return (
    <li>
      <label className={cn('grid cursor-pointer gap-2 rounded-lg border border-border bg-card p-2 transition-colors hover:border-primary focus-within:ring-2 focus-within:ring-ring',
        on ? 'border-primary bg-primary/5' : 'opacity-70')}>
        <span className="relative block aspect-square overflow-hidden rounded-md bg-muted">
          {u && u !== 'error' ? <img src={u} alt="" className="size-full object-cover" loading="lazy" />
            : <span className="grid size-full place-items-center text-muted-foreground"><Icono n={u === 'error' ? 'image-off' : 'image'} /></span>}
          <Checkbox className="absolute top-2 left-2" checked={on} onCheckedChange={(v) => cambiar(v === true)} aria-label={`Adjuntar ${a.nombre}`} />
        </span>
        <span className="grid min-w-0 text-xs">
          <b className="break-all font-medium">{a.nombre}</b>
          <span className="text-muted-foreground">{a.numero} · {pesoPacs(a.bytes)}</span>
        </span>
      </label>
    </li>
  );
}
