import { lazy, Suspense, useState } from 'react';
import type { ArchivoPacs, EstudioPacs } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, confirmar, toast } from '@/kit';
import { SeccionPacs } from '../comun/Bloques';
import { LISTA, SUB } from '../comun/clases';
import { apiBlob } from '@/lib/api';
import * as api from '../api';
import { useImagen } from './visor/imagenes';
import { imprimirLamina } from './collage/imprimir';
import type { Pedido } from './collage/EditorCollage';
import * as pdf from '../pdf';

/**
 * Collage de imágenes en el visor: «Crear collage» y los guardados con su miniatura, editar (vuelve a abrir su receta),
 * imprimir (solo la imagen en su hoja) y eliminar (a la papelera). El editor se descarga solo al abrirlo.
 */
const Editor = lazy(() => import('./collage/EditorCollage').then((m) => ({ default: m.EditorCollage })));

function Fila({ eid, a, editable, editar, cambio }: { eid: number; a: ArchivoPacs; editable: boolean; editar: () => void; cambio: () => void }) {
  const u = useImagen(a.id);
  const imprimir = async () => { try { const b = await apiBlob(api.urlArchivo(a.id, 'ver')), x = URL.createObjectURL(b); imprimirLamina(x, null, a.ancho ?? 0, a.alto ?? 0); window.setTimeout(() => URL.revokeObjectURL(x), 120_000); } catch (e) { toast('error', (e as Error).message); } };
  const borrar = async () => {
    const r = await confirmar({ title: '¿Eliminar este collage?', text: 'Las imágenes del estudio no se tocan; el collage queda en la papelera.', confirmButtonText: 'Eliminar collage', confirmButtonColor: 'danger' });
    if (!r.isConfirmed) return;
    try { await api.enviar('eliminar_imagen', { archivo_id: a.id }); toast('ok', 'Collage eliminado'); cambio(); } catch (e) { toast('error', (e as Error).message); }
  };
  return (
    <li className="flex min-w-0 items-center gap-2 rounded-lg border border-border bg-muted p-2">
      <span className="grid h-11 w-14 flex-none place-items-center overflow-hidden rounded-md bg-visor text-visor-tenue [&_img]:size-full [&_img]:object-cover [&>svg]:size-4">
        {u && u !== 'error' ? <img src={u} alt="" /> : <Icono n={u === 'error' ? 'image-off' : 'loader'} />}</span>
      <div className="grid min-w-0 flex-1"><b className="truncate text-sm font-semibold">{a.nombre.replace(/\.(png|jpe?g)$/i, '')}</b>
        <small className={SUB}>{a.ancho ? `${a.ancho} × ${a.alto} px · ` : ''}{(a.bytes / 1048576).toFixed(1)} MB</small></div>
      <div className="flex flex-none flex-wrap justify-end gap-2">
        {editable && <BotonIcono icono="pencil" etiqueta="Editar collage" onClick={editar} />}
        <BotonIcono icono="printer" etiqueta="Imprimir collage (solo la imagen)" onClick={() => void imprimir()} />
        <BotonIcono icono="file-text" etiqueta="PDF del collage" onClick={() => pdf.hojaImagenes(eid, a)} />
        {editable && <BotonIcono icono="trash-2" etiqueta="Eliminar collage" tono="danger" onClick={() => void borrar()} />}
      </div>
    </li>
  );
}

export function Collages({ e, editable, cambio }: { e: EstudioPacs; editable: boolean; cambio: () => void }) {
  const [pedido, setPedido] = useState<Pedido | null>(null), cols = e.archivos.filter((a) => a.es_collage);
  const editar = async (a: ArchivoPacs) => {
    try { const r = await api.recetaCollage(a.id); if (!r.receta) toast('warn', 'Este collage se guardó antes de poder editarse: elige de nuevo las imágenes.'); setPedido({ receta: r.receta, archivoId: r.receta ? a.id : null }); }
    catch (x) { toast('error', (x as Error).message); }
  };
  return (
    <SeccionPacs titulo={editable ? 'Collage de imágenes' : 'Collages guardados'} icono="layout-grid">
      {editable && <p className="m-0 text-sm text-muted-foreground">Une varias imágenes en una lámina para imprimir o adjuntar al correo, a la resolución real de las imágenes.</p>}
      {editable && <Boton variante="soft" tamano="sm" icono="layout-grid" className="justify-self-start" disabled={!e.archivos.some((a) => a.es_imagen && !a.es_collage)} onClick={() => setPedido({ receta: null, archivoId: null })}>Crear collage</Boton>}
      {cols.length > 0 && <ul className={LISTA}>{cols.map((a) => <Fila key={a.id} eid={e.id} a={a} editable={editable} editar={() => void editar(a)} cambio={cambio} />)}</ul>}
      {pedido && <Suspense fallback={null}><Editor e={e} pedido={pedido} onCerrar={(g) => { setPedido(null); if (g) cambio(); }} /></Suspense>}
    </SeccionPacs>
  );
}
