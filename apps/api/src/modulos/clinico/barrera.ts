import { uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { err, puede, type Quien } from '../ventas/comun';
import { estadoCobro } from '../ventas/estadoCobro';
import { fin13Activo } from './ordenes';

/**
 * fin-13d · La barrera de firmar y entregar (`docs/auditoria/flujo-6-clinico.md` §5; D1 y D10 de Carlos, 7-dic-2026).
 * - firmar: siempre, salvo lo anulado y lo atendido sin factura que no es urgente (el médico tratante recibe su copia);
 * - entregar (enviar, PDF final, QR público): solo pagado, cubierto, a crédito aprobado, cortesía o legado, y lo urgente
 *   o crítico aunque deba (queda en la bitácora). Con fin-13 encendido pide además «Entregar informes y documentos».
 * Lo que no tiene orden (antes de fin-13) pasa como siempre. Responde 409 `cobro_pendiente` con la factura y el saldo.
 */
export type AccionCobro = 'firmar' | 'entregar';
const rd = (n: number) => `RD$ ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export async function exigirCobro(q: Quien, ordenId: number | null, accion: AccionCobro, que: string, p?: Peticion): Promise<void> {
  if (accion === 'entregar' && (await fin13Activo()) && !puede(q, 'puede_entregar_documentos'))
    throw err('Para enviar, imprimir o descargar la versión final necesitas el permiso «Entregar informes y documentos».', 403, 'sin_permiso');
  if (!ordenId) return;
  const r = await estadoCobro(ordenId);
  if (!r) return;
  const pasa = accion === 'firmar' ? r.firmar : r.entregar;
  if (pasa) {
    // Lo urgente o crítico pasa aunque falte el pago o la factura: queda dicho en la bitácora (D1). Firmar con saldo es lo normal.
    if (p && (r.estado === 'por_facturar' || (accion === 'entregar' && r.estado === 'pendiente')))
      await registrarLog(q.uid, `${accion}_urgente`, 'cobro_clinico', `${que}: ${accion === 'firmar' ? 'firmado' : 'entregado'} por urgencia con el cobro ${r.estado === 'pendiente' ? `pendiente (saldo ${rd(r.saldo)})` : 'sin factura'}`, p, { referencia: ordenId });
    return;
  }
  throw err(mensajeCobro(r.estado, r.factura?.numero ?? null, r.saldo, accion, que), 409, 'cobro_pendiente');
}

export function mensajeCobro(estado: string, factura: string | null, saldo: number, accion: AccionCobro, que: string): string {
  if (estado === 'anulado') return `${que}: su facturación se anuló, así que no se ${accion === 'firmar' ? 'firma' : 'entrega'}. Para atenderlo, factúralo de nuevo.`;
  if (estado === 'por_facturar') return `${que} se atendió sin factura: factúralo en Caja para ${accion === 'firmar' ? 'firmarlo' : 'entregarlo'}.`;
  return `${que} se entrega cuando se pague la factura${factura ? ` ${factura}` : ''} (saldo ${rd(saldo)}). Ya puede firmarse y el médico tratante lo recibe; solo se retiene la entrega al paciente.`;
}

/**
 * H2 (cierre de fin-13, auditor-flujos): con fin-13 encendido, el estudio PACS, la evaluación y el certificado no se crean
 * a mano sin orden: nacen de su factura (Caja, POS o Agenda) o de «Atender sin factura» en la Agenda.
 */
export async function exigirPuertaConOrden(que: string): Promise<void> {
  if (await fin13Activo())
    throw err(`Factura primero: ${que} nace de su factura (Caja o Agenda) o de «Atender sin factura» en la Agenda; ya no se crea a mano.`, 409, 'factura_primero');
}

/** D10 en el PDF: con fin-13, quien no tiene «Entregar informes y documentos» ve el PDF como vista previa. */
export async function sinPermisoEntrega(q?: Quien | null): Promise<boolean> {
  return !!q && (await fin13Activo()) && !puede(q, 'puede_entregar_documentos');
}

/** ¿Se puede entregar? Sin lanzar: para el QR público y las listas (H16). Sin orden = sí. */
export async function puedeEntregar(ordenId: number | null): Promise<boolean> {
  if (!ordenId) return true;
  return (await estadoCobro(ordenId))?.entregar ?? true;
}

/** La orden del registro clínico (estudio PACS o evaluación); null si es de antes de fin-13. */
export async function ordenDe(tipo: 'pacs' | 'evaluacion', id: number): Promise<number | null> {
  const t = tipo === 'pacs' ? 'pacs.estudios' : 'clinico.evaluaciones';
  return (await uno<{ o: number | null }>(`SELECT orden_id::int AS o FROM ${t} WHERE id = :id`, { id }))?.o ?? null;
}

/** H16: lo público (QR) se entrega si el cobro lo permite o si ya se entregó antes. Con fin-13 apagado, siempre. */
export async function exigirEntregaPublica(ordenId: number | null, yaEntregado: boolean): Promise<void> {
  if (yaEntregado || !(await fin13Activo()) || (await puedeEntregar(ordenId))) return;
  throw err('Tu informe está listo y firmado. Para recibirlo, pasa por la clínica o comunícate con nosotros.', 403, 'entrega_retenida');
}
