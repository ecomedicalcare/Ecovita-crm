import { randomBytes } from 'node:crypto';
import { enviarLiqSchema, nombreMesLiq, type ComprobantePagoLiq, type DocumentoHonorario, type PagoLiq } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import { enviarCorreo, urlApp } from '../acceso/correo';
import type { Peticion } from '../acceso/registro';
import { exigir, puede, validar, type Quien } from '../nomina/comun';
import { registrarLog } from '../perfil/registro';
import { CORREO_VALIDO, DIAS_ENLACE, M, huellaEnlace } from './comun';
import { datosConstancia } from './constancia';
import { fotoLiquidacion, gestiona } from './liq-leer';

/**
 * Comprobante de pago y envío al médico (hon-3b2, L6 y L12). El comprobante de pago lleva la constancia de retención.
 * El envío manda por correo un enlace personal de un solo uso que vence en 7 días (como el volante de nómina): solo se
 * guarda su huella, abrirlo lo gasta y todo queda en la bitácora. Nada de esto es público.
 */
const DIAS = DIAS_ENLACE, CORREO = CORREO_VALIDO, huella = huellaEnlace;

/** L12: la liquidación con sus pagos vigentes (los de su compra). */
export async function datosPagoLiq(id: number, c?: Cliente): Promise<ComprobantePagoLiq> {
  const d = await fotoLiquidacion(id, c);
  const pagos = d.compra_id ? await sel<PagoLiq>(`SELECT p.fecha::text AS fecha, p.monto::float8 AS monto, p.forma, coalesce(p.referencia, '') AS referencia,
      coalesce(CASE p.origen_tipo WHEN 'caja' THEN (SELECT nombre FROM contabilidad.caja_chica WHERE id = p.origen_id)
        ELSE (SELECT nombre_banco FROM contabilidad.bancos WHERE id = p.origen_id) END, '') AS origen
    FROM compras.pagos p WHERE p.factura_id = :f AND NOT p.anulado ORDER BY p.fecha, p.id`, { f: d.compra_id }, c) : [];
  const ced = await uno<{ v: string | null }>(`SELECT cedula AS v FROM clinico.medicos WHERE id = :id`, { id: d.medico_id }, c);
  return { ...d, pagos, cedula: ced?.v ?? null };
}

export async function imprimirPagoLiq(q: Quien, id: number, p: Peticion): Promise<ComprobantePagoLiq> {
  const d = await datosPagoLiq(id);
  if (!d.pagos.length) throw new HttpError(409, 'Todavía no tiene pagos: el comprobante sale después del primer pago.', 'pagos');
  await registrarLog(q.uid, 'exportar_pago_honorarios', M, `Comprobante de pago de ${d.numero} (${d.medico}, ${nombreMesLiq(d.mes)})`, p,
    { referencia: id, estricto: true });
  return d;
}

/** L6 y L12: manda al médico su liquidación (antes de aprobar, para que la revise) o su comprobante de pago. */
export async function enviarLiquidacion(q: Quien, i: unknown, p: Peticion) {
  const x = validar(enviarLiqSchema, i);
  if (x.doc === 'liquidacion' && !gestiona(q)) exigir(q, 'puede_gestionar_honorarios', 'Enviar la liquidación pide gestionar los honorarios.');
  if (x.doc === 'pago' && !gestiona(q) && !puede(q, 'puede_pagar_nomina')) exigir(q, 'puede_pagar_nomina', 'Enviar el comprobante de pago pide «Pagar nómina».');
  const d = await datosPagoLiq(x.id);
  if (d.estado === 'anulada') throw new HttpError(409, 'Está anulada: no se envía.', 'estado');
  if (x.doc === 'pago' && !d.pagos.length) throw new HttpError(409, 'Todavía no tiene pagos: el comprobante se envía después del primer pago.', 'pagos');
  const m = await uno<{ correo: string | null }>(`SELECT nullif(trim(email), '') AS correo FROM clinico.medicos WHERE id = :id`, { id: d.medico_id });
  const correo = m?.correo ?? '';
  if (!CORREO.test(correo)) throw new HttpError(409, `${d.medico} no tiene un correo válido: agréguelo en su ficha de médico.`, 'correo');
  const token = randomBytes(32).toString('base64url'), mes = nombreMesLiq(d.mes), esPago = x.doc === 'pago';
  await ej(`INSERT INTO nomina.honorario_enlaces (liquidacion_id, doc, huella, correo, vence_en, creado_por)
    VALUES (:id, :doc, :h, :c, now() + make_interval(days => :d), :u)`, { id: x.id, doc: x.doc, h: huella(token), c: correo, d: DIAS, u: q.uid });
  const ok = await enviarCorreo(correo, d.medico, `${esPago ? 'Comprobante de pago' : 'Liquidación'} de honorarios · ${mes}`,
    esPago ? 'Su comprobante de pago' : 'Su liquidación de honorarios',
    [esPago ? `Ya está disponible el comprobante del pago de sus honorarios de ${mes}, con la constancia de retención.`
      : `Ya está disponible el detalle de sus honorarios de ${mes}. Revíselo y, si algo no coincide, avísele a la administración antes del pago.`,
    `El enlace es personal, sirve una sola vez y vence en ${DIAS} días. Al abrirlo puede imprimirlo o guardarlo en PDF.`],
    { texto: esPago ? 'Ver mi comprobante' : 'Ver mi liquidación', url: urlApp(`/honorario?t=${token}`) },
    'Si usted no esperaba este correo, no abra el enlace y avísele a la administración de la clínica.');
  await registrarLog(q.uid, 'enviar_honorarios', M, `${ok ? 'Envió' : 'No pudo enviar'} ${esPago ? 'el comprobante de pago' : 'la liquidación'} ${d.numero} a ${d.medico}`, p,
    { referencia: x.id });
  // Sin correo enviado, el enlace no sirve a nadie: se borra para no dejar uno vivo sin dueño.
  if (!ok) await ej(`DELETE FROM nomina.honorario_enlaces WHERE huella = :h`, { h: huella(token) });
  if (!ok) throw new HttpError(502, 'No se pudo enviar el correo: revise el correo de salida en Configuraciones.', 'correo');
  return { mensaje: `Enviado a ${correo}. El enlace vence en ${DIAS} días.` };
}

/** El médico abre su documento con el enlace del correo: una sola vez y antes de que venza. */
export async function abrirDocHonorario(token: string, p: Peticion): Promise<DocumentoHonorario> {
  if (!/^[A-Za-z0-9_-]{30,60}$/.test(token)) throw new HttpError(404, 'El enlace no es válido.', 'enlace');
  const r = await tx(async (c) => {
    const e = await uno<{ id: number; liq: number | null; doc: DocumentoHonorario['doc']; medico: number | null; anio: number | null; por: number | null;
      usado: boolean; vencido: boolean }>(`SELECT id::int, liquidacion_id::int AS liq, doc, medico_id::int AS medico, anio, creado_por::int AS por,
      usado_en IS NOT NULL AS usado, vence_en < now() AS vencido FROM nomina.honorario_enlaces WHERE huella = :h FOR UPDATE`, { h: huella(token) }, c);
    if (!e) throw new HttpError(404, 'El enlace no es válido.', 'enlace');
    if (e.usado) throw new HttpError(410, 'Este enlace ya se usó. Pida a la administración que le envíe uno nuevo.', 'usado');
    if (e.vencido) throw new HttpError(410, 'Este enlace venció. Pida a la administración que le envíe uno nuevo.', 'vencido');
    await ej(`UPDATE nomina.honorario_enlaces SET usado_en = now() WHERE id = :id`, { id: e.id }, c);
    // hon-4a2: la constancia es del médico y del año; la firma quien la mandó
    const doc: DocumentoHonorario = e.doc === 'constancia'
      ? { doc: 'constancia', datos: await datosConstancia(e.medico ?? 0, e.anio ?? 0, e.por ?? 0, c) }
      : { doc: e.doc, datos: await datosPagoLiq(e.liq ?? 0, c) } as DocumentoHonorario;
    return { e, doc };
  });
  const d = r.doc;
  const que = d.doc === 'constancia' ? `su constancia de retención ${d.datos.anio}` : `${d.doc === 'pago' ? 'su comprobante de pago' : 'su liquidación'} ${d.datos.numero}`;
  await registrarLog(0, 'ver_honorarios_enlace', M, `${d.datos.medico} abrió ${que} con el enlace del correo`, p, { referencia: r.e.liq ?? r.e.medico ?? 0 });
  return d;
}
