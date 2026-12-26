import type { PdfVenta } from '@ecovita/shared';
import { Alternar, Campo, CampoArea, CampoNumero, Icono, Interruptor, Rotulo } from '@/kit';
import { Tarjeta } from '../empresa/piezas';
import { MarcoSeccion, useSeccion } from '../secciones/useSeccion';
import { Papeles, PreviaFactura } from './PreviaFactura';
import { EnlaceCorreos } from '../../plantillas/correos/EnlaceCorreos';
import { ANCHO, AYUDA, CAMPOS, CON_PREVIA, MONO } from '../clases';

/**
 * Configuraciones › Finanzas › Facturación y Caja (fin-4c): el PDF de la factura, la validez de las cotizaciones y los
 * mensajes al enviarlas; y las reglas de la Caja (turno obligatorio, fondo sugerido, diferencia tolerada, arqueo).
 */
const VARS = '{cliente} {documento} {numero} {total} {vence} {enlace} {centro} {telefono_centro}';

export function Facturacion() {
  const s = useSeccion('facturacion');
  const txt = (k: string, l: string, filas = 1) => filas > 1
    ? <CampoArea className={ANCHO} etiqueta={l} rows={filas} value={s.b<string>(k)} onChange={(e) => s.poner(k, e.target.value)} />
    : <Campo className={ANCHO} etiqueta={l} value={s.b<string>(k)} onChange={(e) => s.poner(k, e.target.value)} />;
  return (
    <MarcoSeccion s={s} titulo="Facturación">{() => <>
      <div className={CON_PREVIA}><Tarjeta id="cfgFactPdf" icono="file-text" tinte="blue" titulo="PDF de la factura" desc="Mismo estilo de la receta y la orden médica, para facturas y cotizaciones">
        <div className={CAMPOS}>
          <div className={`flex min-w-0 flex-col gap-2 ${ANCHO}`}><Rotulo>Papel</Rotulo><Papeles valor={s.b<string>('fact_pdf_formato')} onCambiar={(v) => s.poner('fact_pdf_formato', v)} /></div>
          <CampoNumero etiqueta="Validez de las cotizaciones" unidad="días" min={1} max={120} valor={s.b<number>('cot_validez_dias')}
            onCambiar={(v) => s.poner('cot_validez_dias', Math.max(1, Math.min(120, Number(v) || 15)))} />
          <Interruptor etiqueta="Marca de agua con el logo" checked={s.b<boolean>('fact_pdf_marca_agua')} onChange={(e) => s.poner('fact_pdf_marca_agua', e.target.checked)} />
          <Interruptor etiqueta="Sello de la clínica en el pie" checked={s.b<boolean>('fact_pdf_sello')} onChange={(e) => s.poner('fact_pdf_sello', e.target.checked)} />
          <div className={`flex min-w-0 flex-col gap-2 ${ANCHO}`}><Rotulo>Comprobante de papel (B01, B02…)</Rotulo>
            <Alternar etiqueta="Modalidad B01/B02" valor={s.b<string>('fact_pdf_modelo_b')} onCambiar={(v) => s.poner('fact_pdf_modelo_b', v)}
              opciones={[{ valor: 'clasico', etiqueta: 'Con firmas y sello' }, { valor: 'moderno', etiqueta: 'Moderno' }]} />
            <small className={AYUDA}>El e-CF (E31, E32…) siempre sale con la representación impresa de la DGII: QR abajo a la izquierda con el código de seguridad y la fecha de la firma digital.</small></div>
          <Interruptor etiqueta="Sello digital «Recibo pagado» al cobrarla" disabled={s.b<string>('fact_pdf_modelo_b') === 'moderno'} checked={s.b<boolean>('fact_pdf_recibo_pagado')} onChange={(e) => s.poner('fact_pdf_recibo_pagado', e.target.checked)} />
          <Interruptor etiqueta="Firma del vendedor, «Entregado por» y «Recibido por»" disabled={s.b<string>('fact_pdf_modelo_b') === 'moderno'} checked={s.b<boolean>('fact_pdf_firmas')} onChange={(e) => s.poner('fact_pdf_firmas', e.target.checked)} />
          {txt('fact_pdf_pie', 'Frase del pie')}
          {txt('fact_pdf_terminos', 'Términos y condiciones (debajo de las notas)', 3)}
          <div className={`flex min-w-0 flex-col gap-2 ${ANCHO}`}><Rotulo>Ticket térmico (voucher) · botón «Ticket» de la factura y del POS</Rotulo>
            <div className="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-2"><Alternar etiqueta="Ancho del rollo" valor={String(s.b<number>('fact_ticket_ancho'))} onCambiar={(v) => s.poner('fact_ticket_ancho', Number(v))}
              opciones={[{ valor: '80', etiqueta: '80 mm' }, { valor: '58', etiqueta: '58 mm' }]} />
              <Interruptor etiqueta="Logo en el ticket" checked={s.b<boolean>('fact_ticket_logo')} onChange={(e) => s.poner('fact_ticket_logo', e.target.checked)} /></div></div>
        </div>
      </Tarjeta>
      <PreviaFactura base={(s.d?.extra as { pdf?: Pick<PdfVenta, 'centro' | 'cfg'> } | undefined)?.pdf} cfg={{ formato: s.b<PdfVenta['cfg']['formato']>('fact_pdf_formato'),
        marca_agua: s.b<boolean>('fact_pdf_marca_agua'), sello: s.b<boolean>('fact_pdf_sello'), pie: s.b<string>('fact_pdf_pie'), terminos: s.b<string>('fact_pdf_terminos'),
        ticket_ancho: s.b<number>('fact_ticket_ancho') === 58 ? 58 : 80, ticket_logo: s.b<boolean>('fact_ticket_logo'),
        modelo_b: s.b<string>('fact_pdf_modelo_b') === 'moderno' ? 'moderno' : 'clasico', recibo_pagado: s.b<boolean>('fact_pdf_recibo_pagado'), firmas: s.b<boolean>('fact_pdf_firmas') }} /></div>
      <Tarjeta id="cfgFactEnvio" icono="send" tinte="violet" titulo="Mensajes al enviarla" desc={<>Correo (con el PDF adjunto) y WhatsApp. Variables: <code className={MONO}>{VARS}</code></>}>
        <EnlaceCorreos correo="factura" />
        <div className={CAMPOS}>{txt('fact_envio_asunto', 'Asunto del correo')}{txt('fact_envio_cuerpo', 'Cuerpo del correo', 7)}{txt('fact_envio_wa', 'Mensaje de WhatsApp', 4)}</div>
      </Tarjeta>
    </>}</MarcoSeccion>
  );
}

export function Caja() {
  const s = useSeccion('caja');
  const num = (k: string, l: string, suf: string, max: number, ayuda?: string) => <CampoNumero etiqueta={l} unidad={suf} ayuda={ayuda} min={0} max={max} valor={s.b<number>(k)}
    onCambiar={(v) => s.poner(k, Math.max(0, Math.min(max, Number(v) || 0)))} />;
  return (
    <MarcoSeccion s={s} titulo="Caja">{() => <>
      <Tarjeta id="cfgCaja" icono="banknote" tinte="amber" titulo="Turnos de caja" desc="Se abren y cierran en Ventas › Caja; los cobros del turno quedan enlazados">
        <div className={CAMPOS}>
          <Interruptor etiqueta="Obligatorio abrir caja para cobrar" checked={s.b<boolean>('caja_obligatoria')} onChange={(e) => s.poner('caja_obligatoria', e.target.checked)} />
          <Interruptor etiqueta="Arqueo billete por billete al cerrar" checked={s.b<boolean>('caja_conteo_billetes')} onChange={(e) => s.poner('caja_conteo_billetes', e.target.checked)} />
          <Interruptor etiqueta="Cierre ciego: el cajero cuenta sin ver lo esperado" checked={s.b<boolean>('caja_cierre_ciego')} onChange={(e) => s.poner('caja_cierre_ciego', e.target.checked)} />
          {num('caja_fondo_sugerido', 'Fondo inicial sugerido', 'RD$', 10_000_000)}
          {num('caja_diferencia_tolerada', 'Diferencia tolerada al cerrar', 'RD$', 1_000_000, 'Más que esto pide explicar la diferencia.')}
          <Campo etiqueta="Prefijo de los turnos" ayuda={<>Ej.: {s.b<string>('caja_prefijo') || 'CAJ'}-{new Date().getFullYear()}-00001</>} maxLength={6} value={s.b<string>('caja_prefijo')} onChange={(e) => s.poner('caja_prefijo', e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
        </div>
        <p className={AYUDA}><Icono n="info" /> Aprobar diferencias, cerrar el turno de otra persona y reabrir un turno lo hace quien tiene «Supervisar caja» (al principio, quien puede «Anular facturas»); queda en la bitácora. Con el cierre ciego, si el primer conteo no cuadra se pide un reconteo.</p>
      </Tarjeta>
      <Tarjeta id="cfgPosOffline" icono="cloud-off" tinte="violet" titulo="POS sin conexión" desc="Qué sale cuando el punto de venta cobra sin internet (pos-3)">
        <Alternar etiqueta="Modo sin conexión" valor={s.b<string>('pos_offline_modo')} onCambiar={(v) => s.poner('pos_offline_modo', v)}
          opciones={[{ valor: 'diferido', etiqueta: 'Comprobante al volver (recomendado)', icono: 'clock' }, { valor: 'serie_b', etiqueta: 'Serie B', icono: 'receipt' }]} />
        <p className={AYUDA}><Icono n="info" /> {s.b<string>('pos_offline_modo') === 'serie_b'
          ? 'Modelo 4.2 de la DGII: el equipo emite con NCF de serie B reservados por adelantado.'
          : 'Modelo 3.2 de la DGII: el ticket dice «Documento no válido para fines fiscales» y el e-CF se emite al volver la conexión.'}</p>
        <div className={CAMPOS}>{num('pos_bloque_tamano', 'Números reservados por equipo', 'por bloque', 2000)}</div>
      </Tarjeta>
    </>}</MarcoSeccion>
  );
}
