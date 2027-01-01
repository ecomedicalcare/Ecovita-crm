import { sinFormula, type DatosFacturar, type PendienteFacturar } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { guardarVenta } from '../ventas/guardar';
import type { Quien } from './acceso';
import { contactoDeEmpresa } from './cotizar';
import { permisosFin } from './finanzas';
import { armarLineas } from './lineas';

/**
 * Factura consolidada de una empresa (empresas-6, plan-empresas §7): junta a los empleados atendidos de una jornada o de
 * todas las jornadas de un mes que aún no se cobraron, una línea por servicio y tipo de examen (precio del tarifario, con
 * el volumen de esa factura), y la deja en borrador en Ventas para revisarla y emitirla con su NCF o e-CF de crédito
 * fiscal. Atendido = la evaluación ya empezó (borrador o finalizada) o la cita se completó. Cada empleado queda marcado
 * con su factura; si esa factura se borra o se anula, vuelve a quedar por facturar.
 */
const SIN_FACTURA = `NOT EXISTS (SELECT 1 FROM ventas.documentos fd WHERE fd.id = x.factura_id AND fd.deleted_at IS NULL AND fd.estado <> 'anulada')`;
const ATENDIDO = `((v.id IS NOT NULL AND v.deleted_at IS NULL AND v.estado IN ('borrador', 'finalizado'))
  OR (c.id IS NOT NULL AND c.deleted_at IS NULL AND c.estado = 'completada'))`;
const BASE = `FROM ocupacional.jornada_empleados x
  JOIN ocupacional.jornadas j ON j.id = x.jornada_id AND j.deleted_at IS NULL AND j.estado <> 'anulada'
  LEFT JOIN agenda.citas c ON c.id = x.cita_id
  LEFT JOIN clinico.evaluaciones v ON v.id = x.evaluacion_id
  LEFT JOIN finanzas.items i ON i.id = j.item_id
  LEFT JOIN ocupacional.tipos_examen t ON t.clave = j.tipo_examen
 WHERE j.empresa_id = :e AND ${ATENDIDO} AND ${SIN_FACTURA}`;

/** Empleados atendidos y sin facturar, por jornada (lo que ofrece el modal «Facturar»). */
export async function pendientesFacturar(empresa: number): Promise<PendienteFacturar[]> {
  return sel<PendienteFacturar>(`SELECT j.id::int AS jornada_id, j.nombre, to_char(j.fecha, 'YYYY-MM-DD') AS fecha, coalesce(i.nombre, '') AS servicio,
      j.item_id::int AS item_id, coalesce(j.tipo_examen, '') AS tipo_examen, coalesce(t.nombre, '') AS tipo_nombre, count(*)::int AS atendidos,
      coalesce(i.precio, 0)::float AS precio_catalogo
    ${BASE} GROUP BY j.id, i.nombre, i.precio, t.nombre ORDER BY j.fecha DESC, j.id DESC LIMIT 200`, { e: empresa });
}

export async function cuantosPorFacturar(empresa: number): Promise<number> {
  return Number((await uno<{ n: number }>(`SELECT count(*)::int AS n ${BASE}`, { e: empresa }))?.n ?? 0);
}

export async function facturarEmpresa(q: Quien, empresa: number, d: DatosFacturar, p: Peticion) {
  if (!permisosFin(q).facturar) throw new HttpError(403, 'Para facturar necesitas crear facturas.', 'sin_permiso');
  const filtro = d.modo === 'jornada' ? 'AND j.id = :j' : `AND to_char(j.fecha, 'YYYY-MM') = :mes`;
  const filas = await sel<{ id: number; item_id: number | null; tipo: string; jornada: string }>(`SELECT x.id::int, j.item_id::int AS item_id,
      coalesce(j.tipo_examen, '') AS tipo, j.nombre || ' (' || to_char(j.fecha, 'DD/MM/YYYY') || ')' AS jornada ${BASE} ${filtro} ORDER BY j.fecha, x.orden, x.id`,
  { e: empresa, j: d.jornada_id, mes: d.mes });
  if (!filas.length) throw new HttpError(422, d.modo === 'jornada' ? 'Esa jornada no tiene empleados atendidos por facturar.' : 'Ese mes no tiene empleados atendidos por facturar.', 'vacio');
  if (filas.some((f) => !f.item_id)) throw new HttpError(422, 'Alguna jornada no tiene servicio: ponle el servicio del catálogo para saber qué cobrar.', 'sin_servicio');
  // Una línea por servicio y tipo de examen; la cantidad es la de esta factura (de ella sale el precio por volumen)
  const grupos = new Map<string, { item_id: number; tipo_examen: string; cantidad: number }>();
  for (const f of filas) {
    const k = `${f.item_id}|${f.tipo}`, g = grupos.get(k);
    if (g) g.cantidad++; else grupos.set(k, { item_id: f.item_id!, tipo_examen: f.tipo, cantidad: 1 });
  }
  const lineas = await armarLineas(empresa, [...grupos.values()]);
  const contacto = await tx((t) => contactoDeEmpresa(empresa, q.uid, t));
  const c = await uno<{ nombre: string; rnc: string | null; correo: string | null; tel: string | null }>(`SELECT nombre, rnc, correo, telefono AS tel FROM finanzas.contactos WHERE id = :c`, { c: contacto });
  const jornadas = [...new Set(filas.map((f) => f.jornada))];
  const notas = [d.orden_compra && `Orden de compra: ${d.orden_compra}`, `${jornadas.length === 1 ? 'Jornada' : 'Jornadas'}: ${jornadas.join(', ')}`.slice(0, 300),
    `${filas.length} ${filas.length === 1 ? 'empleado' : 'empleados'} (detalle en el anexo).`, d.notas].filter(Boolean).join('\n').slice(0, 1000);
  const r = await guardarVenta(q, { tipo: 'factura', cliente: { tipo: 'contacto', id: contacto, nombre: c?.nombre, rnc: c?.rnc ?? '', correo: c?.correo ?? '', telefono: c?.tel ?? '' },
    lineas, notas }, p);
  // Si otra persona facturó a alguno de estos empleados a la vez, este borrador se descarta para no cobrar dos veces
  const marcados = await tx(async (t) => {
    const n = await ej(`UPDATE ocupacional.jornada_empleados x SET factura_id = :f WHERE x.id = ANY(:ids::bigint[]) AND ${SIN_FACTURA}`, { f: r.id, ids: filas.map((f) => f.id) }, t);
    if (n !== filas.length) await ej(`UPDATE ventas.documentos SET deleted_at = now(), deleted_by = :u WHERE id = :f AND estado = 'borrador'`, { f: r.id, u: q.uid }, t);
    return n;
  });
  if (marcados !== filas.length) throw new HttpError(409, 'Alguien facturó a parte de estos empleados al mismo tiempo. Vuelve a abrir «Facturar».', 'choque');
  await registrarLog(q.uid, 'facturar_empresa', 'empresas', `Facturó ${filas.length} empleados (${d.modo === 'jornada' ? 'una jornada' : `el mes ${d.mes}`}) en un borrador`, p, { referencia: empresa });
  return { id: r.id, msg: 'Factura en borrador: revísala y emítela en Ventas.' };
}

/** Anexo por empleado de una factura de la empresa (CSV que Excel abre con tildes); queda en la bitácora. */
export async function anexoFactura(q: Quien, empresa: number, factura: number, p: Peticion): Promise<Response> {
  if (!permisosFin(q).ver) throw new HttpError(403, 'Para ver el anexo necesitas ver facturas.', 'sin_permiso');
  const f = await uno<{ numero: string; ncf: string }>(`SELECT coalesce(d.numero, '') AS numero, coalesce(d.ncf, '') AS ncf FROM ventas.documentos d
    JOIN finanzas.contactos k ON k.id = d.contacto_id WHERE d.id = :f AND k.empresa_id = :e AND d.tipo = 'factura' AND d.deleted_at IS NULL`, { f: factura, e: empresa });
  if (!f) throw new HttpError(404, 'Esa factura no es de esta empresa.', 'no_encontrado');
  const filas = await sel<Record<string, string | number>>(`SELECT j.nombre AS jornada, to_char(j.fecha, 'DD/MM/YYYY') AS fecha,
      trim(pa.nombre || ' ' || coalesce(pa.apellido, '')) AS empleado, coalesce(nullif(pa.cedula, ''), pa.pasaporte, '') AS documento,
      coalesce(m.cargo, pa.cargo, '') AS cargo, coalesce(i.nombre, '') AS servicio, coalesce(t.nombre, '') AS tipo,
      coalesce(l.precio, 0)::float AS precio
    FROM ocupacional.jornada_empleados x JOIN ocupacional.jornadas j ON j.id = x.jornada_id JOIN clinico.pacientes pa ON pa.id = x.paciente_id
    LEFT JOIN ocupacional.empleados m ON m.paciente_id = x.paciente_id AND m.empresa_id = :e AND m.deleted_at IS NULL
    LEFT JOIN finanzas.items i ON i.id = j.item_id LEFT JOIN ocupacional.tipos_examen t ON t.clave = j.tipo_examen
    LEFT JOIN LATERAL (SELECT precio FROM ventas.lineas WHERE documento_id = :f AND item_id = j.item_id ORDER BY (descripcion = i.nombre || coalesce(' · ' || t.nombre, '')) DESC LIMIT 1) l ON true
   WHERE x.factura_id = :f ORDER BY j.fecha, x.orden, x.id`, { f: factura, e: empresa });
  const c = (v: unknown) => `"${sinFormula(v).replace(/"/g, '""')}"`;
  const lineas = [['Jornada', 'Fecha', 'Empleado', 'Cédula o pasaporte', 'Cargo', 'Servicio', 'Tipo de examen', 'Precio'].join(';'),
    ...filas.map((r) => [c(r.jornada), c(r.fecha), c(r.empleado), c(r.documento), c(r.cargo), c(r.servicio), c(r.tipo), Number(r.precio).toFixed(2)].join(';'))];
  await registrarLog(q.uid, 'exportar_anexo_factura', 'empresas', `Descargó el anexo por empleado de la factura ${f.numero} (${filas.length} empleados)`, p, { referencia: empresa, estricto: true });
  return new Response(`﻿${lineas.join('\r\n')}\r\n`, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store, private',
    'Content-Disposition': `attachment; filename="anexo-${(f.ncf || f.numero || String(factura)).replace(/[^\w-]/g, '')}.csv"` } });
}
