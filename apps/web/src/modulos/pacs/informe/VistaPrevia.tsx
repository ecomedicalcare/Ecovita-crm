import { useEffect, useRef, useState } from 'react';
import { Boton, Icono, Modal } from '@/kit';

/**
 * Vista previa del documento (pxPrevModal del informe y la de Plantillas): el HTML que arma `obtener` se reparte en
 * hojas dentro de un marco, marcado «VISTA PREVIA». No guarda nada. En el informe ofrece «Firmar y finalizar».
 */
interface P { obtener: () => Promise<string>; onCerrar: () => void; firmar?: () => void; titulo?: string; subtitulo?: string; acciones?: React.ReactNode; nota?: string }

export function VistaPrevia({ obtener, onCerrar, firmar, titulo = 'Vista previa del informe', subtitulo = 'Así quedará el PDF al firmar. Todavía no se guarda ni se firma.', acciones, nota }: P) {
  const marco = useRef<HTMLIFrameElement>(null), [estado, setEstado] = useState<'carga' | 'ok' | string>('carga');
  useEffect(() => {
    let vivo = true;
    void (async () => {
      try {
        const { paginar, esperarImagenes } = await import('../../evaluaciones/pdf/paginar');
        const html = (await obtener()).replace('</style>', '.bar{display:none!important}</style>');
        const f = marco.current; if (!vivo || !f) return;
        f.addEventListener('load', async () => { const d = f.contentDocument; if (!d) return; await esperarImagenes(d); paginar(d); if (vivo) setEstado('ok'); }, { once: true });
        f.srcdoc = html;
      } catch (e) { if (vivo) setEstado(e instanceof Error ? e.message : String(e)); }
    })();
    return () => { vivo = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Modal abierto onCerrar={onCerrar} titulo={titulo} subtitulo={subtitulo} icono="file-search" tamano="xl"
      pie={<><span className="mr-auto inline-flex items-center gap-2 text-sm text-muted-foreground max-md:hidden [&>svg]:size-4"><Icono n="info" /> {nota ?? (firmar ? 'El QR de verificación aparece al firmar.' : 'Con un paciente de ejemplo.')}</span>
        <Boton variante="ghost" icono="pencil" onClick={onCerrar}>{firmar ? 'Seguir editando' : 'Cerrar'}</Boton>{acciones}{firmar && <Boton variante="ok" icono="badge-check" onClick={firmar}>Firmar y finalizar</Boton>}</>}>
      <div className="relative h-160 overflow-hidden rounded-md bg-muted max-md:h-120">
        {estado !== 'ok' && <div className="absolute inset-0 grid place-content-center justify-items-center gap-2 text-sm text-muted-foreground">{estado === 'carga' ? <><span className="size-6 animate-spin rounded-full border-3 border-border border-t-primary motion-reduce:animate-none" aria-hidden="true" /> Preparando la vista previa…</> : <><Icono n="circle-x" /> {estado}</>}</div>}
        <iframe ref={marco} sandbox="allow-same-origin" className="block size-full border-0" title="Vista previa del informe en PDF" hidden={estado !== 'ok'} />
      </div>
    </Modal>
  );
}
