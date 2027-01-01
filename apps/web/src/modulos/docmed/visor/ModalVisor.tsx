import { useEffect, useRef, useState } from 'react';
import { activarDoc } from '@/lib/ventanaDoc';
import type { PdfDoc } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Modal, toast } from '@/kit';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';
import { abrirPdf } from '../api';
import { abrirEnvio } from '../envio/util';
import { docReceta } from '../diseno/documento';
import { cn } from '@/lib/utils';
import { SIMBOLO_LLENO, conK } from '../clases';
import { Versiones } from './Versiones';

/**
 * Visor del PDF (Visor de indicaciones.js): el documento dentro de un modal grande, con chips para pasar entre los
 * emitidos juntos, «Imprimir», «Descargar» (el PDF con el mismo diseño), «Enviar» y abrir en otra pestaña.
 * Imprimir o descargar suman al contador de impresiones, como el CRM.
 */
const B = '/api/docmed/';
/** La hoja sin la barra y, en pantallas angostas, a escala (se ve como el papel, sin apretar el texto). */
const vista = async (d: PdfDoc) => (await docReceta([d], false, false)).replace('.hoja{', '.hoja{max-width:none!important;');

export function ModalVisor({ ids, inicio, onCerrar, puedeEnviar }: { ids: number[] | null; inicio: number; onCerrar: () => void; puedeEnviar: boolean }) {
  const [docs, setDocs] = useState<PdfDoc[]>([]);
  const [i, setI] = useState(0);
  const [ocupado, setOcupado] = useState(false);
  const [previas, setPrevias] = useState<PdfDoc | null>(null);
  const fr = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (!ids?.length) return;
    setDocs([]); setI(Math.min(inicio, ids.length - 1));
    Promise.all(ids.map((id) => api<PdfDoc>(`${B}pdf?id=${id}&contar=0`, { cache: 'no-store' }))).then(setDocs)
      .catch((e: Error) => { toast('error', e.message); onCerrar(); });
  }, [ids]); // eslint-disable-line react-hooks/exhaustive-deps

  const d = docs[i];
  const [html, setHtml] = useState('');
  useEffect(() => { setHtml(''); if (d) void vista(d).then(setHtml); }, [d]);
  const contar = (id: number) => void api(`${B}pdf?id=${id}`, { cache: 'no-store' }).then(() => invalidar(B)).catch(() => undefined);
  const imprimir = () => { if (!d) return; fr.current?.contentWindow?.print(); contar(d.id); };
  const descargar = async () => {
    if (!d) return;
    setOcupado(true);
    try {
      const { pdfBytes, guardar } = await import('../pdf/bytes');
      guardar(new Blob([(await pdfBytes([d])) as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }), `${d.numero || `indicacion-${d.id}`}.pdf`);
      contar(d.id);
    } catch (e) { toast('error', e instanceof Error ? e.message : 'No se pudo generar el PDF.'); } finally { setOcupado(false); }
  };
  return (<>
    <Modal abierto={!!ids} onCerrar={onCerrar} tamano="xl" acento={d?.T.color}
      titulo={d ? <span className="inline-flex items-center gap-2"><span className={SIMBOLO_LLENO} style={conK(d.T.color)} aria-hidden="true">{d.T.simbolo}</span>{d.T.titulo}</span> : 'Documento'}
      subtitulo={d ? `${d.numero} · ${d.paciente.nombre}` : 'Cargando…'}
      pie={<div className="flex w-full flex-wrap items-center gap-2 max-sm:*:flex-1">
        {d && <BotonIcono icono="external-link" etiqueta="Abrir en otra pestaña" onClick={() => void abrirPdf([d.id], false)} />}
        {!!d?.correcciones && <Boton variante="ghost" icono="history" onClick={() => setPrevias(d)}>Versiones anteriores ({d.correcciones})</Boton>}
        {d && puedeEnviar && d.estado !== 'anulada' && <Boton variante="ghost" icono="send" onClick={() => { onCerrar(); abrirEnvio(d.id); }}>Enviar</Boton>}
        <span className="flex-1 max-sm:hidden" />
        <Boton variante="soft" icono="download" ocupado={ocupado} disabled={!d} onClick={() => void descargar()}>Descargar</Boton>
        <Boton variante="primary" icono="printer" disabled={!d} onClick={imprimir}>Imprimir</Boton></div>}>
      {docs.length > 1 && <div className="scroll-oculto flex gap-2 overflow-x-auto pb-2" role="tablist" aria-label="Documentos">{docs.map((x, j) => (
        <button key={x.id} type="button" role="tab" aria-selected={j === i} className={cn('inline-flex min-h-10 flex-none cursor-pointer items-center gap-2 rounded-full border px-4 text-sm text-foreground outline-none focus-visible:ring-3 focus-visible:ring-k/40 active:scale-97 pointer-coarse:min-h-12 [&>svg]:size-4 [&>svg]:text-k', j === i ? 'border-k bg-k/12' : 'border-border bg-card')} style={conK(x.T.color)} onClick={() => setI(j)}>
          <Icono n={x.T.ico} /> {x.T.label} <b>{x.numero}</b></button>))}</div>}
      <div className="relative h-visor overflow-hidden rounded-lg border border-border bg-muted">
        {d && html ? <iframe ref={fr} key={d.id} sandbox="allow-same-origin allow-modals" title={`Vista de ${d.numero}`} className="block size-full border-0 bg-muted" srcDoc={html} onLoad={(e) => { const doc = e.currentTarget.contentDocument; if (doc) activarDoc(doc, { escalar: true }); }} />
          : <div className="absolute inset-0 grid place-items-center" role="status" aria-label="Cargando el documento"><span className="size-8 rounded-full border-3 border-primary/25 border-t-primary animable:animate-spin" /></div>}
      </div>
    </Modal>
    <Versiones id={previas?.id ?? null} numero={previas?.numero ?? ''} onCerrar={() => setPrevias(null)} />
  </>);
}
