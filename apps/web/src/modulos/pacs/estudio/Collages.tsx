import { lazy, Suspense, useState } from 'react';
import type { ArchivoPacs, EstudioPacs } from '@ecovita/shared';
import { Boton, Icono, confirmar, toast } from '@/kit';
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
    const r = await confirmar({ title: '¿Eliminar este collage?', text: 'Las imágenes del estudio no se tocan; el collage queda en la papelera.', confirmButtonText: 'Eliminar', confirmButtonColor: '#dc2626' });
    if (!r.isConfirmed) return;
    try { await api.enviar('eliminar_imagen', { archivo_id: a.id }); toast('ok', 'Collage eliminado'); cambio(); } catch (e) { toast('error', (e as Error).message); }
  };
  return (
    <li className="px-col">
      <span className="px-col__img">{u && u !== 'error' ? <img src={u} alt="" /> : <Icono n={u === 'error' ? 'image-off' : 'loader'} />}</span>
      <div className="px-col__t"><b>{a.nombre.replace(/\.(png|jpe?g)$/i, '')}</b><small>{a.ancho ? `${a.ancho} × ${a.alto} px · ` : ''}{(a.bytes / 1048576).toFixed(1)} MB</small></div>
      <div className="px-col__acts">
        {editable && <button type="button" className="ck-iconbtn" aria-label="Editar collage" title="Editar" onClick={editar}><Icono n="pencil" /></button>}
        <button type="button" className="ck-iconbtn" aria-label="Imprimir collage" title="Imprimir (solo la imagen)" onClick={() => void imprimir()}><Icono n="printer" /></button>
        <button type="button" className="ck-iconbtn" aria-label="PDF con membrete" title="PDF con membrete" onClick={() => pdf.hojaImagenes(eid, a)}><Icono n="file-text" /></button>
        {editable && <button type="button" className="ck-iconbtn ck-iconbtn--danger" aria-label="Eliminar collage" title="Eliminar" onClick={() => void borrar()}><Icono n="trash-2" /></button>}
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
    <section className="ck-card px-sec">
      <h2 className="px-sec__t"><Icono n="layout-grid" /> {editable ? 'Collage de imágenes' : 'Collages guardados'}</h2>
      {editable && <p>Une varias imágenes en una lámina para imprimir o adjuntar al correo, a la resolución real de las imágenes.</p>}
      {editable && <Boton variante="soft" tamano="sm" icono="layout-grid" disabled={!e.archivos.some((a) => a.es_imagen && !a.es_collage)} onClick={() => setPedido({ receta: null, archivoId: null })}>Crear collage</Boton>}
      {cols.length > 0 && <ul className="px-cols">{cols.map((a) => <Fila key={a.id} eid={e.id} a={a} editable={editable} editar={() => void editar(a)} cambio={cambio} />)}</ul>}
      {pedido && <Suspense fallback={null}><Editor e={e} pedido={pedido} onCerrar={(g) => { setPedido(null); if (g) cambio(); }} /></Suspense>}
    </section>
  );
}
