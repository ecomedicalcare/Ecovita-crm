import { useEffect, useRef, useState } from 'react';
import type { TextosInforme } from '@ecovita/shared';
import { Boton, Icono, Modal } from '@/kit';

/**
 * Vista previa del PDF antes de firmar (pxPrevModal del CRM): el documento exacto que saldrá al firmar —firma, sellos,
 * espacio del QR y vigencia— con lo escrito en el editor y el firmante elegido, marcado «VISTA PREVIA». No guarda nada.
 */
interface P { id: number; textos: TextosInforme; firmante: number | null; onCerrar: () => void; firmar: () => void }

export function VistaPrevia({ id, textos, firmante, onCerrar, firmar }: P) {
  const marco = useRef<HTMLIFrameElement>(null), [estado, setEstado] = useState<'carga' | 'ok' | string>('carga');
  useEffect(() => {
    let vivo = true;
    void (async () => {
      try {
        const [{ docVistaPrevia }, { paginar, esperarImagenes }] = await Promise.all([import('../pdf/archivo'), import('../../evaluaciones/pdf/paginar')]);
        const html = (await docVistaPrevia(id, textos, firmante)).replace('</style>', '.bar{display:none!important}</style>');
        const f = marco.current; if (!vivo || !f) return;
        f.addEventListener('load', async () => { const d = f.contentDocument; if (!d) return; await esperarImagenes(d); paginar(d); if (vivo) setEstado('ok'); }, { once: true });
        f.srcdoc = html;
      } catch (e) { if (vivo) setEstado(e instanceof Error ? e.message : String(e)); }
    })();
    return () => { vivo = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Modal abierto onCerrar={onCerrar} titulo="Vista previa del informe" subtitulo="Así quedará el PDF al firmar. Todavía no se guarda ni se firma." icono="file-search" tamano="xl"
      pie={<><span className="ck-muted px-pv__nota"><Icono n="info" /> El QR de verificación aparece al firmar.</span>
        <Boton variante="ghost" icono="pencil" onClick={onCerrar}>Seguir editando</Boton><Boton variante="ok" icono="badge-check" onClick={firmar}>Firmar y finalizar</Boton></>}>
      <div className="px-pv">
        {estado !== 'ok' && <div className="px-pv__msg">{estado === 'carga' ? <><span className="px-pv__spin" aria-hidden="true" /> Preparando la vista previa…</> : <><Icono n="circle-x" /> {estado}</>}</div>}
        <iframe ref={marco} className="px-pv__frame" title="Vista previa del informe en PDF" hidden={estado !== 'ok'} />
      </div>
    </Modal>
  );
}
