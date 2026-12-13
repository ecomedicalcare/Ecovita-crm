import type { PdfVenta, ValidacionVenta } from '@ecovita/shared';
import { uno } from '@/lib/pg';
import { cfg, cfgBool, cfgTexto } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { centroYCfg } from '../docmed/pdf';
import { registrarLog } from '../perfil/registro';
import { err, exigir, type Quien } from './comun';
import { leerDoc, leerVenta } from './leer';

/**
 * PDF de la factura (fin-4b): el documento, el emisor (Mi empresa) y los ajustes del PDF. Lo dibuja la web con el mismo
 * sistema de la receta (apps/web/src/modulos/ventas/pdf). El QR lleva a la validación pública (/validar/factura);
 * con el e-CF (fin-5c1) suma el código de seguridad, la fecha de firma y el QR del timbre de la DGII.
 */
const FORMATOS = ['carta', 'media', 'a5'] as const;
export async function ajustesPdf(): Promise<Pick<PdfVenta, 'centro' | 'cfg'>> {
  const { centro } = await centroYCfg(), f = String(await cfgTexto('fact_pdf_formato', 'carta')).toLowerCase();
  return {
    centro,
    cfg: { formato: (FORMATOS as readonly string[]).includes(f) ? f as PdfVenta['cfg']['formato'] : 'carta', marca_agua: await cfgBool('fact_pdf_marca_agua', true),
      marca_alpha: Number(await cfg('fact_pdf_marca_alpha', 0.05)) || 0.05, logo: await cfgBool('logo_facturas_mostrar', true), sello: await cfgBool('fact_pdf_sello', true),
      pie: await cfgTexto('fact_pdf_pie', 'Gracias por su confianza.'), terminos: await cfgTexto('fact_pdf_terminos', ''),
      ticket_ancho: Number(await cfg('fact_ticket_ancho', 80)) === 58 ? 58 : 80, ticket_logo: await cfgBool('fact_ticket_logo', true),
      modelo_b: (await cfgTexto('fact_pdf_modelo_b', 'clasico')) === 'moderno' ? 'moderno' : 'clasico', recibo_pagado: await cfgBool('fact_pdf_recibo_pagado', true),
      firmas: await cfgBool('fact_pdf_firmas', true), vendedor: await cfgBool('fac_vendedor_imprimir', true) },
  };
}

async function extra(id: number): Promise<Pick<PdfVenta, 'codigo_seguridad' | 'fecha_firma' | 'ecf' | 'ncf_vence'>> {
  const r = (await uno<{ codigo_seguridad: string; fecha_firma: string | null; ambiente: string | null; resumen: boolean | null; ff: string | null; total: number | null; vence: string | null }>(`SELECT
      coalesce(d.codigo_seguridad, '') AS codigo_seguridad, d.fecha_firma::text AS fecha_firma, e.ambiente, e.resumen, e.fecha_firma AS ff, e.monto_total::float AS total, (SELECT to_char(s.vence_el, 'YYYY-MM-DD') FROM finanzas.ncf_secuencias s WHERE s.id = d.secuencia_id) AS vence
    FROM ventas.documentos d LEFT JOIN finanzas.ecf_envios e ON e.documento_id = d.id WHERE d.id = :id`, { id }))!;
  return { codigo_seguridad: r.codigo_seguridad, fecha_firma: r.fecha_firma, ncf_vence: r.vence,
    ecf: r.ambiente ? { ambiente: r.ambiente as 'pruebas' | 'certificacion' | 'produccion', resumen: !!r.resumen, fecha_firma: r.ff ?? '', total: r.total ?? 0 } : null };
}

/** Con sesión: el PDF de un documento (no los borradores: no tienen número ni NCF todavía). */
export async function pdfVenta(q: Quien, id: number, p: Peticion): Promise<PdfVenta> {
  exigir(q, 'puede_ver_facturas', 'No tienes permiso para ver las facturas.');
  const doc = await leerVenta(q, id);
  if (doc.estado === 'borrador') throw err('Un borrador no tiene PDF: emítelo primero.');
  await registrarLog(q.uid, 'pdf_factura', 'ventas', `Abrió el PDF de ${doc.tipo === 'cotizacion' ? 'la cotización' : 'la factura'} ${doc.numero}`, p, { referencia: id });
  return { doc, token: doc.token, ...(await extra(id)), ...(await ajustesPdf()) };
}

const OCULTAR = (n: string) => n.split(/\s+/).filter(Boolean).map((p, i) => (i === 0 ? p : `${p[0]}.`)).join(' ');
/** Sin sesión (QR): estado y datos mínimos; con pdf=1 el documento completo (solo si no está anulado). */
export async function validarVenta(token: string, conPdf: boolean): Promise<ValidacionVenta | PdfVenta> {
  if (!/^[a-f0-9]{32,64}$/.test(token)) throw err('El código no es válido.', 404, 'no_encontrado');
  const r = await uno<{ id: number; estado: string }>(`SELECT id::int AS id, estado FROM ventas.documentos WHERE token = :token AND deleted_at IS NULL AND estado <> 'borrador'`, { token });
  if (!r) throw err('No encontramos ese comprobante.', 404, 'no_encontrado');
  const doc = await leerDoc(r.id);
  if (conPdf) {
    if (doc.estado === 'anulada') throw err('El comprobante está anulado.', 410, 'anulado');
    return { doc: { ...doc, cobros: [], envios: [] }, token, ...(await extra(r.id)), ...(await ajustesPdf()) };
  }
  const c = (await ajustesPdf()).centro;
  // empresas-5: si se puede aceptar desde el enlace o quién la aceptó
  const ac = await uno<{ nombre: string | null; en: string | null; vence: string | null; vigente: boolean }>(`SELECT aceptada_nombre AS nombre,
      to_char(aceptada_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS en, to_char(vence, 'YYYY-MM-DD') AS vence,
      coalesce(vence >= (now() AT TIME ZONE 'America/Santo_Domingo')::date, true) AS vigente FROM ventas.documentos WHERE id = :id`, { id: r.id });
  const cot = doc.tipo === 'cotizacion';
  return { aceptable: cot && doc.estado === 'emitida' && !ac?.en && !!ac?.vigente, aceptada: cot && ac?.en ? { nombre: ac.nombre ?? '', fecha: ac.en } : null, vence: ac?.vence ?? null,
    valido: doc.estado !== 'anulada', estado: doc.estado, tipo: doc.tipo, numero: doc.numero, ncf: doc.ncf, ncf_tipo: doc.ncf_tipo, fecha: doc.fecha, total: doc.total,
    moneda: doc.moneda, emisor: c.nombre, rnc_emisor: c.rnc, cliente: OCULTAR(doc.cliente_nombre), pdf: doc.estado !== 'anulada', motivo: doc.estado === 'anulada' ? doc.motivo_anulacion : '' };
}
