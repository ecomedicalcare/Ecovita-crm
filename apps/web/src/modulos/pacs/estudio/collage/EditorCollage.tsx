import { useState } from 'react';
import type { EstudioPacs } from '@ecovita/shared';
import { Boton, Modal, toast } from '@/kit';
import { subirConProgreso } from '@/lib/api';
import { refrescar } from '../../api';
import { exportar } from './motor/lamina';
import type { Receta } from './motor/tipos';
import { imprimirLamina } from './imprimir';
import { useCollage } from './useCollage';
import { Controles } from './Controles';
import { Seleccion } from './Seleccion';
import { Vista } from './Vista';
import { COLUMNA, ESTADO, NOTA, PANEL, REJILLA } from './clases';

/**
 * Editor de collage (PacsCollage del CRM, rehecho): elegir y ordenar imágenes, estilo, hoja, espacios, marco, fondo,
 * disposición y calidad, con la vista previa = lámina final. Guardar sube la lámina en alta calidad como archivo
 * (cada página es un collage; al editar se reemplaza el mismo) e Imprimir manda solo la imagen en su hoja.
 */
export interface Pedido { receta: Partial<Receta> | null; archivoId: number | null }
export function EditorCollage({ e, pedido, onCerrar }: { e: EstudioPacs; pedido: Pedido; onCerrar: (guardado: boolean) => void }) {
  const c = useCollage(e, pedido), [ocupado, setOcupado] = useState(''), listas = c.r.imagenes.every((id) => c.imgs.has(id) || c.fallan.includes(id));
  const paginaLista = (p: number) => (c.pags[p] ?? []).filter((id) => c.imgs.has(id));
  const guardar = async () => {
    setOcupado('Preparando…');
    try {
      const editar = c.archivoId && c.pags.length === 1 ? c.archivoId : null;
      for (let p = 0; p < c.pags.length; p++) {
        const ids = paginaLista(p); if (!ids.length) continue;
        setOcupado(c.pags.length > 1 ? `Generando página ${p + 1} de ${c.pags.length}…` : 'Generando la lámina…');
        const desde = c.pags.slice(0, p).reduce((t, x) => t + x.length, 0), { blob, W, H } = await exportar({ ...c.r, imagenes: ids }, ids, c.imgs, c.info, desde);
        const fd = new FormData(); fd.append('estudio_id', String(e.id)); fd.append('receta', JSON.stringify({ ...c.r, imagenes: ids }));
        fd.append('imagen', blob, blob.type === 'image/png' ? 'collage.png' : 'collage.jpg'); fd.append('nombre', c.pags.length > 1 ? `Collage de imágenes (página ${p + 1} de ${c.pags.length})` : 'Collage de imágenes');
        if (editar) fd.append('archivo_id', String(editar));
        await subirConProgreso('/api/pacs/collage', fd, (f) => setOcupado(`Subiendo${c.pags.length > 1 ? ` página ${p + 1}` : ''}… ${Math.round(f * 100)} % · ${W} × ${H} px`));
      }
      refrescar(); toast('ok', c.pags.length > 1 ? `${c.pags.length} páginas guardadas` : c.archivoId ? 'Collage actualizado' : 'Collage guardado'); onCerrar(true);
    } catch (x) { toast('error', (x as Error).message); } finally { setOcupado(''); }
  };
  const imprimir = async () => {
    const ids = paginaLista(c.pag); if (!ids.length) return;
    setOcupado('Preparando la impresión…');
    try {
      const desde = c.pags.slice(0, c.pag).reduce((t, x) => t + x.length, 0), { blob } = await exportar({ ...c.r, imagenes: ids }, ids, c.imgs, c.info, desde), u = URL.createObjectURL(blob);
      imprimirLamina(u, c.r); window.setTimeout(() => URL.revokeObjectURL(u), 120_000);
    } catch (x) { toast('error', (x as Error).message); } finally { setOcupado(''); }
  };
  return (
    <Modal abierto onCerrar={() => !ocupado && onCerrar(false)} titulo={c.archivoId ? 'Editar collage' : 'Collage de imágenes'} icono="layout-grid" tamano="xl"
      subtitulo="Elige las imágenes, el estilo y la hoja. La vista previa es la lámina final." pie={<>
        {ocupado && <span className={ESTADO} role="status">{ocupado}</span>}
        <Boton variante="ghost" disabled={!!ocupado} onClick={() => onCerrar(false)}>Cerrar</Boton>
        <Boton variante="ghost" icono="printer" disabled={!!ocupado || !listas || !c.r.imagenes.length} onClick={() => void imprimir()}>Imprimir</Boton>
        <Boton variante="primary" icono="save" ocupado={!!ocupado} disabled={!listas || !c.r.imagenes.length} onClick={() => void guardar()}>{c.archivoId ? 'Actualizar collage' : 'Guardar collage'}</Boton></>}>
      <div className={REJILLA}>
        <aside className={PANEL}><Seleccion c={c} /><Controles c={c} /></aside>
        <div className={COLUMNA}>{!listas && c.r.imagenes.length > 0 && <p className={NOTA}>Cargando las imágenes a su tamaño real…</p>}<Vista c={c} /></div>
      </div>
    </Modal>
  );
}
