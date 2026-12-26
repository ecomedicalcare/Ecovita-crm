import type { ClaveAjusteIm, DatosPlantillasIm } from '@ecovita/shared';
import { Alternar, Campo, Icono, Interruptor, Tarjeta } from '@/kit';
import { reciboHtml } from '../../docmed/pdf/recibo';
import { MARCO_TICKET, MarcoEscalado } from '../HojaPrevia';
import { BLOQUE, DOS, FILA, PISTA, PREVIA, PREVIA_TIT, SEC, SEC_CAB } from '../clases';
import type { Borrador } from '../useBorrador';

/**
 * «Ticket de acceso» (qr-2a, V5, Carlos, 18-dic-2026; antes «Recibo QR»): comprobante para impresora térmica de 80 o
 * 58 mm con los documentos de la visita, el QR al portal del paciente y la clave. NO es de pago. La vista previa usa el
 * MISMO ticket que se imprime desde la Agenda, Recetas y Órdenes, PACS, Certificados y Evaluaciones.
 */
const DATOS: [ClaveAjusteIm, string][] = [['im_recibo_cedula', 'Documento (últimos 4)'], ['im_recibo_edad', 'Edad'], ['im_recibo_medico', 'Médico'],
  ['im_recibo_docs', 'Documentos de la visita'], ['im_recibo_sello', 'Timbre del centro']];
const SIN_AUTO = '<style>body{background:transparent!important;overflow:hidden} .acc{display:none!important}</style>';

export function SeccionRecibo({ d, b }: { d: DatosPlantillasIm; b: Borrador }) {
  const aj = b.aj!;
  const papel = aj.im_recibo_papel === '58' ? 58 : 80;
  const r = { ...d.recibo, cfg: { papel: papel as 58 | 80, titulo: aj.im_recibo_titulo || 'Ticket de acceso', cedula: aj.im_recibo_cedula, edad: aj.im_recibo_edad, medico: aj.im_recibo_medico,
    docs: aj.im_recibo_docs, sello: aj.im_recibo_sello, mensaje: aj.im_recibo_mensaje, pie: aj.im_recibo_pie } };
  const html = reciboHtml(r, false, true).replace('</head>', `${SIN_AUTO}</head>`);
  const campo = (k: ClaveAjusteIm, t: string, max: number) => (
    <Campo etiqueta={t} maxLength={max} value={String(aj[k])} onChange={(e) => b.poner(k, e.target.value as never)} />
  );
  return (
    <section className={SEC}>
      <header className={SEC_CAB}><h2>Ticket de acceso</h2>
        <p>Un comprobante para la impresora térmica con los documentos de la visita, el QR al portal del paciente y la clave. <b>No es de pago</b>: con él, el paciente ve y descarga sus documentos. Cada impresión trae una clave nueva.</p></header>
      <div className={DOS}>
        <Tarjeta clase={BLOQUE}>
          <div className={FILA}>
            <div className="flex flex-col gap-2"><span className="text-xs font-bold tracking-wide">Papel</span>
              <Alternar etiqueta="Papel" valor={String(papel)} onCambiar={(v) => b.poner('im_recibo_papel', v)} opciones={[{ valor: '80', etiqueta: '80 mm' }, { valor: '58', etiqueta: '58 mm' }]} /></div>
          </div>
          {campo('im_recibo_titulo', 'Título', 60)}
          <div className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2">{DATOS.map(([k, t]) => <Interruptor key={k} etiqueta={t} checked={aj[k] === true} onChange={(e) => b.poner(k, e.target.checked as never)} />)}</div>
          {campo('im_recibo_mensaje', 'Mensaje sobre el QR', 160)}
          {campo('im_recibo_pie', 'Pie', 100)}
          <Interruptor etiqueta="Imprimirlo solo al cobrar (Agenda, Punto de venta y Ventas)" checked={aj.im_recibo_al_cobrar === true} onChange={(e) => b.poner('im_recibo_al_cobrar', e.target.checked as never)} />
          <p className={PISTA}><Icono n="printer" /> Al cobrar algo clínico sale solo, detrás de la factura, una vez por visita. También se imprime desde la cita en la Agenda, la factura, cada documento de Recetas y Órdenes, el estudio de PACS, Certificados y Evaluaciones («Ticket de acceso al portal»); reimprimirlo pide confirmar porque anula la clave anterior.</p>
        </Tarjeta>
        <aside className={PREVIA} aria-label="Vista previa del ticket">
          <div className={PREVIA_TIT}><Icono n="eye" /> Así se imprime <small>datos de ejemplo · {papel} mm</small></div>
          <MarcoEscalado html={html} ancho={papel + 12} alto={200} autoAlto etiqueta="Vista previa del ticket" clase={MARCO_TICKET} />
        </aside>
      </div>
    </section>
  );
}
