import { useEffect, useRef, useState } from 'react';
import { Boton, Icono, Modal, toast } from '@/kit';
import { idsFiltro, type FiltrosDl } from './api';
import { zipDl, type AvanceZip } from './pdf/zip';

/** ZIP de PDFs (DocSeleccion.zip / generar_zip): de la selección o de todo el filtro (solo firmados), con avance y cancelar. */
export function ModalZip({ pedido, filtro, cerrar }: { pedido: { ids: number[] | null } | null; filtro: Partial<FiltrosDl>; cerrar: () => void }) {
  const [a, setA] = useState<AvanceZip | null>(null), cancelado = useRef(false);
  useEffect(() => {
    if (!pedido) return;
    cancelado.current = false; setA(null);
    void (async () => {
      try {
        const ids = pedido.ids ?? await idsFiltro(filtro);
        if (!ids.length) { toast('info', 'No hay PDFs disponibles para descargar.'); cerrar(); return; }
        const r = await zipDl(ids, (x) => !cancelado.current && setA(x), () => cancelado.current);
        if (r) toast(r.ok ? 'ok' : 'error', r.ok ? `ZIP listo: ${r.ok} PDF(s)${r.errores.length ? ` · ${r.errores.length} con error` : ''}.` : 'No hay PDFs disponibles para descargar.');
      } catch (e) { toast('error', (e as Error).message); }
      cerrar();
    })();
  }, [pedido]); // eslint-disable-line react-hooks/exhaustive-deps
  const pct = a && a.total ? Math.round((a.hechos / a.total) * 100) : 0;
  return (
    <Modal abierto={!!pedido} onCerrar={() => { cancelado.current = true; cerrar(); }} titulo="ZIP de PDFs" subtitulo="Se arma aquí mismo: no cierres esta pestaña." icono="package" tamano="sm"
      pie={<Boton variante="ghost" onClick={() => { cancelado.current = true; cerrar(); }}>Cancelar</Boton>}>
      <div className="grid gap-2">
        <p className="m-0 flex items-center gap-2 font-semibold"><Icono n="loader-circle" className="animable:animate-spin" /> {a ? `Preparando ${a.hechos + 1 > a.total ? a.total : a.hechos + 1} de ${a.total}…` : 'Buscando los documentos…'}</p>
        <div className="ck-meter"><i style={{ width: `${pct}%`, background: 'var(--ck-acc)' }} /></div>
        {a?.actual && <small className="truncate text-xs text-muted-foreground">{a.actual}</small>}
      </div>
    </Modal>
  );
}
