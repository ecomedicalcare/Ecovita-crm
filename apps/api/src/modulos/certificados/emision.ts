import { randomBytes } from 'node:crypto';
import { tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { exigirCobro, exigirEntregaPublica, puedeEntregar } from '../clinico/barrera';
import { fin13Activo } from '../clinico/ordenes';
import { ligarConsulta } from '../consultorio/ligar';
import { exigirFirma } from '../medicos/autorizados';
import { err, exigir, log, puede, type Quien } from './comun';
import { codigoCorto, siguienteNumero } from './numero';

/**
 * fin-13d (parte 2) · Certificados con la barrera de cobro (D6 de Carlos, 7-dic-2026; migración 083):
 * - con fin-13 el certificado nace en BORRADOR, ligado a la orden de certificado del paciente, sin número ni QR;
 * - «Emitir» pasa la barrera de firmar (lo atendido sin factura no se emite, salvo urgente) y le da número, código y QR;
 * - enviar, apostillar y el PDF final respetan la entrega (D1): retenida, el PDF sale sin firma, sello ni QR.
 * Sin fin-13 (fin13_desde vacío) nada cambia: se emite al crear y nada se retiene.
 */
type I = Record<string, unknown>;

/** La orden de certificado del paciente que aún no tiene certificado: la pedida (si vale) o la más vieja. */
export async function ordenCert(pac: number, pedida: number, c?: Cliente): Promise<number | null> {
  const r = await uno<{ id: number }>(`SELECT o.id::int FROM clinico.ordenes o WHERE o.paciente_id = :p AND o.servicio = 'certificado' AND o.estado <> 'anulada'
      AND (:o = 0 OR o.id = :o) AND NOT EXISTS (SELECT 1 FROM documentos.certificados x WHERE x.orden_id = o.id AND x.deleted_at IS NULL)
    ORDER BY o.creado_en, o.id LIMIT 1`, { p: pac, o: pedida }, c);
  if (pedida && !r) throw err('Esa orden de certificado no es de este paciente, está anulada o ya tiene su certificado.', 409, 'orden');
  return r?.id ?? null;
}

/** «Emitir» un borrador: barrera de firmar y, en la misma transacción, número, código corto, QR, emisión y vencimiento. */
export async function emitir(q: Quien, i: I, p: Peticion) {
  exigir(puede(q, 'puede_crear_certificados'), 'No tienes permiso para emitir certificados.');
  const id = Number(i.cert_id) || 0;
  const a = await uno<{ orden: number | null; consulta: number | null; paciente: number; med: number | null; cof: number | null }>(`SELECT medico_ref_id::int AS med, medico_cofirmante_id::int AS cof, orden_id::int AS orden, consulta_id::int AS consulta, paciente_id::int AS paciente FROM documentos.certificados WHERE id = :id AND estado = 'borrador' AND deleted_at IS NULL`, { id });
  if (!a) throw err('El certificado no existe o ya se emitió.', 404, 'no_encontrado');
  await ligarConsulta(q, a.consulta, a.paciente);
  await exigirFirma(q, a.med);
  await exigirFirma(q, a.cof);
  await exigirCobro(q, a.orden, 'firmar', 'El certificado', p);
  const r = await tx(async (cx) => {
    await cx.query(`SELECT pg_advisory_xact_lock(hashtext('cert_numero'))`);
    const numero = await siguienteNumero(cx), codigo = await codigoCorto(cx);
    return uno<{ n: string }>(`UPDATE documentos.certificados SET numero_certificado = :numero, codigo_corto = :codigo, qr_token = :tok, estado = 'activo',
        fecha_emision = now(), fecha_vencimiento = current_date + coalesce(dias_vigencia, 90), emitido_por = :u, pdf_hash = NULL, pdf_ruta = NULL, pdf_generado_en = NULL,
        actualizado_en = now() WHERE id = :id AND estado = 'borrador' AND deleted_at IS NULL RETURNING numero_certificado AS n`,
    { id, numero, codigo, tok: randomBytes(16).toString('hex'), u: q.uid }, cx);
  });
  if (!r) throw err('Otra persona ya emitió este certificado. Recarga la página.', 409, 'estado');
  await log(q, 'emitir_certificado', `Certificado ${r.n} emitido desde el borrador a nombre del médico ID ${a.med}`, p, id);
  const retenida = !(await puedeEntregar(a.orden));
  return { ok: true, cert_id: id, numero: r.n, retenida,
    msg: `Certificado ${r.n} emitido.${retenida ? ' La entrega al paciente queda retenida hasta que se pague la factura.' : ''}` };
}

interface Cert { id: number; estado: string; orden: number | null; n: string | null }
const leer = (id: number) => uno<Cert>(`SELECT id::int, estado, orden_id::int AS orden, numero_certificado AS n FROM documentos.certificados WHERE id = :id AND deleted_at IS NULL`, { id });
/** ¿Ya se le entregó al paciente? (un envío que salió bien): entonces no se retiene más, como en PACS. */
const entregado = async (id: number) => !!(await uno(`SELECT 1 FROM documentos.certificado_envios WHERE certificado_id = :id AND ok LIMIT 1`, { id }));

/** Enviar (correo, WhatsApp) y apostilla: el borrador no sale; lo emitido, según el cobro de su orden y el permiso de entrega. */
export async function exigirEntregaCert(q: Quien, id: number, p: Peticion): Promise<void> {
  const c = await leer(id);
  if (!c) return;
  if (c.estado === 'borrador') throw err('Este certificado está en borrador: emítelo antes de enviarlo.', 409, 'borrador');
  await exigirCobro(q, c.orden, 'entregar', `El certificado ${c.n ?? ''}`.trim(), p);
}

/** PDF: el borrador y lo retenido por el cobro salen como vista previa (sin firma, sello ni QR). Null = sale completo. */
export async function retencionPdf(id: number, estado: string, orden: number | null): Promise<string | null> {
  if (estado === 'borrador') return 'Borrador: el certificado aún no se ha emitido.';
  if (!(await fin13Activo()) || (await puedeEntregar(orden)) || (await entregado(id))) return null;
  return 'Vista previa: la entrega está retenida hasta que se pague la factura.';
}

/** QR público (H16): retenido hasta que se pague, salvo que ya se haya entregado. */
export async function exigirQrCert(id: number, orden: number | null): Promise<void> {
  await exigirEntregaPublica(orden, await entregado(id));
}
