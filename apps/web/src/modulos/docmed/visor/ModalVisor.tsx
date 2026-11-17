import { useEffect, useRef, useState } from 'react';
import type { PdfDoc } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Modal, toast } from '@/kit';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';
import { abrirPdf } from '../api';
import { abrirEnvio } from '../envio/util';
import { documentoHtml } from '../pdf/hoja';
import './visor.css';

/**
 * Visor del PDF (Visor de indicaciones.js): el documento dentro de un modal grande, con chips para pasar entre los
 * emitidos juntos, «Imprimir», «Descargar» (el PDF con el mismo diseño), «Enviar» y abrir en otra pestaña.
 * Imprimir o descargar suman al contador de impresiones, como el CRM.
 */
const B = '/api/docmed/';
/** La hoja sin la barra y, en pantallas angostas, a escala (se ve como el papel, sin apretar el texto). */
const ESCALA = '<script>(function(){function f(){var h=document.querySelector(".hoja");if(!h)return;document.body.style.zoom="";var w=h.offsetWidth+36;document.body.style.zoom=String(Math.min(1,innerWidth/w));}addEventListener("resize",f);addEventListener("beforeprint",function(){document.body.style.zoom=""});addEventListener("afterprint",f);f();})()</script>';
const vista = (d: PdfDoc) => documentoHtml([d]).replace('<div class="bar">', '<div class="bar" style="display:none">').replace('.hoja{', '.hoja{max-width:none!important;').replace('</body>', `${ESCALA}</body>`);

export function ModalVisor({ ids, inicio, onCerrar, puedeEnviar }: { ids: number[] | null; inicio: number; onCerrar: () => void; puedeEnviar: boolean }) {
  const [docs, setDocs] = useState<PdfDoc[]>([]);
  const [i, setI] = useState(0);
  const [ocupado, setOcupado] = useState(false);
  const fr = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (!ids?.length) return;
    setDocs([]); setI(Math.min(inicio, ids.length - 1));
    Promise.all(ids.map((id) => api<PdfDoc>(`${B}pdf?id=${id}&contar=0`, { cache: 'no-store' }))).then(setDocs)
      .catch((e: Error) => { toast('error', e.message); onCerrar(); });
  }, [ids]); // eslint-disable-line react-hooks/exhaustive-deps

  const d = docs[i];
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
  return (
    <Modal abierto={!!ids} onCerrar={onCerrar} tamano="xl" acento={d?.T.color}
      titulo={d ? <span className="dm-vis__tit"><span className="dm-vis__sym" style={{ ['--k' as string]: d.T.color }}>{d.T.simbolo}</span>{d.T.titulo}</span> : 'Documento'}
      subtitulo={d ? `${d.numero} · ${d.paciente.nombre}` : 'Cargando…'}
      pie={<div className="dm-vis__pie">
        {d && <BotonIcono icono="external-link" etiqueta="Abrir en otra pestaña" onClick={() => void abrirPdf([d.id], false)} />}
        {d && puedeEnviar && d.estado !== 'anulada' && <Boton variante="ghost" icono="send" onClick={() => { onCerrar(); abrirEnvio(d.id); }}>Enviar</Boton>}
        <span className="dm-vis__esp" />
        <Boton variante="soft" icono="download" ocupado={ocupado} disabled={!d} onClick={() => void descargar()}>Descargar</Boton>
        <Boton variante="primary" icono="printer" disabled={!d} onClick={imprimir}>Imprimir</Boton></div>}>
      {docs.length > 1 && <div className="dm-vis__docs" role="tablist" aria-label="Documentos">{docs.map((x, j) => (
        <button key={x.id} type="button" role="tab" aria-selected={j === i} className={`dm-vis__chip${j === i ? ' is-on' : ''}`} style={{ ['--k' as string]: x.T.color }} onClick={() => setI(j)}>
          <Icono n={x.T.ico} /> {x.T.label} <b>{x.numero}</b></button>))}</div>}
      <div className="dm-vis__marco">
        {d ? <iframe ref={fr} key={d.id} title={`Vista de ${d.numero}`} srcDoc={vista(d)} />
          : <div className="dm-vis__carga"><span className="dm-vis__spin" /></div>}
      </div>
    </Modal>
  );
}
