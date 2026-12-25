import { useEffect, useRef, useState, type RefObject } from 'react';
import type { ItemCat, OpcionesItems, PaginaItems } from '@ecovita/shared';
import { confirmar, toast } from '@/kit';
import { enviar } from '../api';
import { err } from '../util';
import { CAMBIO, pon, quita } from './clases';
import { destello, engancharArrastre } from './controlador';
import type { EstadoDock } from './Dock';

/**
 * Conecta el arrastre con la lista de Ítems: guarda el código (reordenar_codigo) o la clasificación (clasificar), ofrece
 * «Deshacer» y destella lo que cambió. Solo con permiso de editar y el arrastre activo en las preferencias.
 */
interface Cambio { id: number; codigo: string }
export function useArrastre(ref: RefObject<HTMLElement | null>, d: PaginaItems | undefined, op: OpcionesItems | undefined, ordenCodigo: boolean, sel: number[], modoVista: string) {
  const [dock, setDock] = useState<EstadoDock>({ abierta: false, visible: false, ids: [], it: null });
  const vivo = useRef({ d, op, ordenCodigo, sel });
  vivo.current = { d, op, ordenCodigo, sel };
  const activo = !!(op?.perm.editar && op.prefs.arrastre);
  const destellar = (ids: number[], cod?: boolean) => window.setTimeout(() => ids.forEach((id) => {
    const el = ref.current?.querySelector(`[data-arr="${id}"]`);
    destello(el ?? null);
    if (cod) el?.querySelectorAll('.ck-code').forEach((c) => { quita(c, CAMBIO); void (c as HTMLElement).offsetWidth; pon(c, CAMBIO); });
  }), 450);
  const codigo = async (datos: Record<string, unknown>, deshacer = true) => {
    try {
      const r = await enviar<{ msg: string; cambios: Cambio[]; modo: string; de: number }>('reordenar_codigo', datos);
      if (!r.cambios.length) return;
      destellar(r.cambios.map((c) => c.id), true);
      if (deshacer) toast('ok', r.msg, { ms: 6000, accion: { txt: 'Deshacer', fn: () => void codigo(r.modo === 'correr' ? { id: datos.id, numero: r.de, modo: 'correr' }
        : { id: datos.id, destino_id: datos.destino_id, modo: 'intercambiar' }, false).then(() => toast('ok', 'Códigos como estaban.')) } });
    } catch (x) { toast('error', err(x, 'No se pudo cambiar el código.')); }
  };
  const clasificar = async (cambios: { id: number; categoria_id: number; subcategoria_id: number }[], deshacer = true) => {
    try {
      const r = await enviar<{ msg: string; antes: typeof cambios }>('clasificar', { cambios });
      destellar(cambios.map((c) => c.id));
      if (deshacer) toast('ok', r.msg, { ms: 6000, accion: { txt: 'Deshacer', fn: () => void clasificar(r.antes, false).then(() => toast('ok', 'Clasificación como estaba.')) } });
    } catch (x) { toast('error', err(x, 'No se pudo clasificar.')); }
  };
  useEffect(() => {
    const cont = ref.current;
    if (!cont || !activo) return;
    const items = () => new Map((vivo.current.d?.items ?? []).map((x) => [x.id, x]));
    return engancharArrastre(cont, {
      items, modo: () => vivo.current.op?.prefs.modo ?? 'intercambiar', puedeOrdenar: () => vivo.current.ordenCodigo, seleccion: () => vivo.current.sel,
      abrirDock: (ids, it) => { setDock({ visible: true, abierta: false, ids, it }); requestAnimationFrame(() => setDock((x) => ({ ...x, abierta: true }))); },
      cerrarDock: (z) => { setDock((x) => ({ ...x, abierta: false })); window.setTimeout(() => setDock((x) => ({ ...x, visible: false })), z ? 420 : 260); },
      soltarCodigo: (id, destino) => void (async () => {
        const o = vivo.current.op, a = items().get(id), b = items().get(destino), modo = o?.prefs.modo ?? 'intercambiar';
        if (o?.prefs.confirmar && a && b && !(await confirmar({ icon: 'question', title: '¿Cambiar el código?', confirmButtonText: 'Sí, cambiar',
          text: modo === 'correr' ? `«${a.nombre}» pasa de ${a.codigo} a ${b.codigo} y los del medio se corren un lugar.` : `«${a.nombre}» pasa a ${b.codigo} y «${b.nombre}» a ${a.codigo}.` })).isConfirmed) return;
        await codigo({ id, destino_id: destino, modo });
      })(),
      soltarCategoria: (ids, cat, sub) => {
        const subCat = (sid: number | null) => vivo.current.op?.subcategorias.find((s) => s.id === sid)?.categoria_id ?? 0;
        const cambios = ids.flatMap((id) => { const it: ItemCat | undefined = items().get(id);
          const s2 = sub || (it?.subcategoria_id && subCat(it.subcategoria_id) === cat ? it.subcategoria_id : 0);
          return it && it.categoria_id === cat && (it.subcategoria_id ?? 0) === s2 ? [] : [{ id, categoria_id: cat, subcategoria_id: s2 }]; });
        if (!cambios.length) { toast('info', ids.length > 1 ? 'Esos ítems ya estaban ahí.' : 'Ese ítem ya estaba ahí.'); return; }
        void clasificar(cambios);
      },
    });
  }, [ref, activo, modoVista, !!d?.items.length]); // eslint-disable-line react-hooks/exhaustive-deps
  return { dock, activo, codigo };
}
