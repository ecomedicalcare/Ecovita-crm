import type { ClaveAjusteIm, DatosPlantillasIm } from '@ecovita/shared';
import { Alternar, Icono, Interruptor } from '@/kit';
import { reciboHtml } from '../../docmed/pdf/recibo';
import { MarcoEscalado } from '../HojaPrevia';
import type { Borrador } from '../useBorrador';

/**
 * «Recibo QR» (RONDA 53 del CRM): comprobante para impresora térmica de 80 o 58 mm, timbrado con el centro y el
 * paciente y el QR grande al final. NO es de pago. La vista previa usa el MISMO recibo que se imprime desde cada documento.
 */
const DATOS: [ClaveAjusteIm, string][] = [['im_recibo_cedula', 'Cédula / pasaporte'], ['im_recibo_edad', 'Edad'], ['im_recibo_medico', 'Médico'],
  ['im_recibo_docs', 'Documentos de la misma consulta'], ['im_recibo_sello', 'Timbre del centro']];
const SIN_AUTO = '<style>body{background:transparent!important;overflow:hidden} .acc{display:none!important}</style>';

export function SeccionRecibo({ d, b }: { d: DatosPlantillasIm; b: Borrador }) {
  const aj = b.aj!;
  const papel = aj.im_recibo_papel === '58' ? 58 : 80;
  const r = { ...d.recibo, cfg: { papel: papel as 58 | 80, titulo: aj.im_recibo_titulo, cedula: aj.im_recibo_cedula, edad: aj.im_recibo_edad, medico: aj.im_recibo_medico,
    docs: aj.im_recibo_docs, sello: aj.im_recibo_sello, mensaje: aj.im_recibo_mensaje, pie: aj.im_recibo_pie } };
  const html = reciboHtml(r, false, true).replace('</head>', `${SIN_AUTO}</head>`);
  const campo = (k: ClaveAjusteIm, t: string, max: number) => (
    <label className="ck-field"><span className="ck-lbl">{t}</span>
      <input className="ck-input" maxLength={max} value={String(aj[k])} onChange={(e) => b.poner(k, e.target.value as never)} /></label>
  );
  return (
    <section className="pl-sec">
      <header className="pl-sec__cab"><h2>Recibo QR</h2>
        <p>Un comprobante para la impresora térmica, timbrado con los datos del centro y del paciente, y el QR en grande al final. <b>No es de pago</b>: sirve para que el paciente descargue o verifique su documento.</p></header>
      <div className="pl-dos">
        <div className="ck-card pl-bloque">
          <div className="pl-fila">
            <div className="ck-field"><span className="ck-lbl">Papel</span>
              <Alternar etiqueta="Papel" valor={String(papel)} onCambiar={(v) => b.poner('im_recibo_papel', v)} opciones={[{ valor: '80', etiqueta: '80 mm' }, { valor: '58', etiqueta: '58 mm' }]} /></div>
            <div className="ck-field"><span className="ck-lbl">El QR abre</span>
              <Alternar etiqueta="El QR abre" valor={aj.im_recibo_qr} onCambiar={(v) => b.poner('im_recibo_qr', v)}
                opciones={[{ valor: 'validar', etiqueta: 'La verificación' }, { valor: 'descarga', etiqueta: 'La descarga del PDF' }]} /></div>
          </div>
          {campo('im_recibo_titulo', 'Título', 60)}
          <div className="pl-checks">{DATOS.map(([k, t]) => <Interruptor key={k} etiqueta={t} checked={aj[k] === true} onChange={(e) => b.poner(k, e.target.checked as never)} />)}</div>
          {campo('im_recibo_mensaje', 'Mensaje sobre el QR', 160)}
          {campo('im_recibo_pie', 'Pie', 100)}
          <p className="pl-hint"><Icono n="printer" /> Se imprime desde cada documento de Recetas y Órdenes (botón <b>QR</b> o «Más acciones › Recibo QR»).</p>
        </div>
        <aside className="pl-prev pl-prev--tk" aria-label="Vista previa del recibo">
          <div className="pl-prev__tit"><Icono n="eye" /> Así se imprime <small>datos de ejemplo · {papel} mm</small></div>
          <MarcoEscalado html={html} ancho={papel + 12} alto={200} autoAlto etiqueta="Vista previa del recibo" clase="pl-marco--tk" />
        </aside>
      </div>
    </section>
  );
}
