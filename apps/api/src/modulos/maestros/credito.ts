import { tienePermiso } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { fin13Activo } from '../clinico/ordenes';
import type { Quien } from './contactos';

/**
 * fin-13f · Crédito aprobado y límite (H8, `docs/auditoria/flujo-6-clinico.md` §4 y §7). Una empresa, ARS o convenio con
 * crédito aprobado recibe sus informes aunque su factura tenga saldo, mientras su deuda viva no pase el límite
 * (`estadoCobro` → `credito`). Aprobar, quitar o cambiar el límite pide «Aprobar crédito a clientes» y queda en la
 * bitácora con lo de antes y lo de después. Con fin-13 encendido, la factura que haría pasar el límite no se emite.
 */
const rd = (n: number) => `RD$ ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const puedeAprobar = (q: Quien) => tienePermiso(q.claims.permisos, q.claims.rol, 'puede_aprobar_credito');

export async function aprobarCredito(q: Quien, i: Record<string, unknown>, p: Peticion) {
  if (!puedeAprobar(q)) throw new HttpError(403, 'Para aprobar créditos necesitas el permiso «Aprobar crédito a clientes».', 'sin_permiso');
  const id = Number(i.id) || 0, aprobado = i.aprobado === true, motivo = String(i.motivo ?? '').trim().slice(0, 300);
  const lim = Math.max(0, Math.min(1e11, Math.round((Number(i.limite) || 0) * 100) / 100));
  if (motivo.length < 5) throw new HttpError(400, 'Escribe el motivo (al menos 5 letras): queda en la bitácora.', 'motivo');
  // En una transacción con el contacto bloqueado: el «antes» de la bitácora es el que de verdad se cambió
  const a = await tx(async (t) => {
    const x = await uno<{ nombre: string; tipo: string; aprobado: boolean; limite: number }>(`SELECT nombre, tipo, credito_aprobado AS aprobado, limite_credito::float AS limite
      FROM finanzas.contactos WHERE id = :id AND deleted_at IS NULL FOR UPDATE`, { id }, t);
    if (!x) throw new HttpError(404, 'Ese contacto ya no existe.', 'no_encontrado');
    if (aprobado && x.tipo === 'proveedor') throw new HttpError(400, 'El crédito se aprueba a clientes (empresas, ARS o convenios), no a proveedores.', 'tipo');
    await uno(`UPDATE finanzas.contactos SET credito_aprobado = :ap::boolean, limite_credito = :lim::numeric, credito_aprobado_por = CASE WHEN :ap::boolean THEN :u::bigint ELSE NULL END,
        credito_aprobado_en = CASE WHEN :ap::boolean THEN now() ELSE NULL END WHERE id = :id RETURNING id`, { ap: aprobado, lim: aprobado ? lim : x.limite, u: q.uid, id }, t);
    return x;
  });
  const txt = aprobado ? `Crédito aprobado a «${a.nombre}» ${lim ? `con límite de ${rd(lim)}` : 'sin límite'}` : `Crédito de «${a.nombre}» quitado`;
  await registrarLog(q.uid, aprobado ? 'aprobar_credito' : 'quitar_credito', 'finanzas', `${txt}. Motivo: ${motivo}`, p,
    { antes: { credito_aprobado: a.aprobado, limite_credito: a.limite }, nuevos: { credito_aprobado: aprobado, limite_credito: aprobado ? lim : a.limite }, referencia: id });
  return { mensaje: `${txt}.` };
}

/** Al guardar la ficha: el límite de un crédito aprobado solo lo cambia quien aprueba créditos. */
export function exigirLimite(q: Quien, antes: { credito_aprobado?: boolean; limite_credito?: number } | null | undefined, lim: number) {
  if (antes?.credito_aprobado && Number(antes.limite_credito ?? 0) !== lim && !puedeAprobar(q))
    throw new HttpError(403, 'Este cliente tiene el crédito aprobado: su límite lo cambia quien tiene «Aprobar crédito a clientes».', 'sin_permiso');
}

/** En la transacción de emitir (H8): con fin-13, un cliente con crédito aprobado no pasa su límite con esta factura (en pesos). */
export async function exigirLimiteCredito(t: Cliente, contactoId: number | null, total: number, tasa = 1) {
  if (!contactoId || !(await fin13Activo())) return;
  // FOR UPDATE: dos facturas a la vez del mismo cliente se esperan y la segunda ya ve la primera
  const k = await uno<{ nombre: string; limite: number }>(`SELECT nombre, limite_credito::float AS limite FROM finanzas.contactos
    WHERE id = :id AND credito_aprobado AND coalesce(limite_credito, 0) > 0 FOR UPDATE`, { id: contactoId }, t);
  if (!k) return;
  const vivo = Number((await uno<{ v: number }>(`SELECT coalesce(sum((v.total - v.pagado - v.acreditado) * coalesce(nullif(v.tasa_cambio, 0), 1)), 0)::float AS v
    FROM ventas.documentos v WHERE v.contacto_id = :id AND v.tipo = 'factura' AND v.estado IN ('emitida', 'parcial', 'vencida') AND v.deleted_at IS NULL`, { id: contactoId }, t))?.v ?? 0);
  const esta = Math.round(total * (tasa || 1) * 100) / 100;
  if (vivo + esta <= k.limite + 0.005) return;
  throw new HttpError(409, `Esta factura pasa el límite de crédito de «${k.nombre}»: debe ${rd(vivo)}, la factura es de ${rd(esta)} y el límite es ${rd(k.limite)}. Cóbrala al contado o pide que le suban el límite.`, 'limite_credito');
}
