import { redondear2, type MetodoCobro } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { cfgBool } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { sesionAbierta } from './caja';
import { cobrarVenta } from './cobros';
import { err, puede, type Quien } from './comun';
import { emitirVenta } from './emitir';
import { guardarVenta } from './guardar';

/**
 * Agenda › Cobrar cita → factura (fin-4c2): al cobrar una cita se emite su factura (con su NCF) con los estudios de la
 * cita y el precio final (el descuento de la cita se reparte en las líneas), y el cobro entra al turno de caja. Una cita
 * tiene una sola factura vigente. El precio de la Agenda es el que paga el paciente: las líneas van sin ITBIS.
 */
export async function facturaDeCita(citaId: number) {
  return (await uno<{ id: number; numero: string; ncf: string; estado: string }>(`SELECT id::int AS id, coalesce(numero, '') AS numero, coalesce(ncf, '') AS ncf, estado
    FROM ventas.documentos WHERE cita_id = :c AND tipo = 'factura' AND estado <> 'anulada' AND deleted_at IS NULL ORDER BY id DESC LIMIT 1`, { c: citaId })) ?? null;
}

/** Antes de cobrar la cita: si se va a facturar, que se pueda (permiso y turno de caja si es obligatorio). */
export async function puedeFacturarCita(q: Quien) {
  if (!puede(q, 'puede_crear_facturas')) throw err('Para emitir la factura necesitas el permiso «Facturar» (puedes cobrar sin factura).', 403, 'sin_permiso');
  if ((await cfgBool('caja_obligatoria', false)) && !(await sesionAbierta(q.uid))) throw err('Abre tu turno de caja antes de cobrar (Ventas › Caja), o cobra sin factura.', 409, 'sin_caja');
}

export const metodoDe = (nombre: string): MetodoCobro => {
  const n = nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  return n.includes('efectivo') ? 'efectivo' : n.includes('tarjeta') ? 'tarjeta' : n.includes('transfer') || n.includes('deposito') ? 'transferencia'
    : n.includes('cheque') ? 'cheque' : n.includes('seguro') || n.includes('ars') ? 'seguro' : 'otro';
};

export async function facturarCita(q: Quien, citaId: number, metodoNombre: string, p: Peticion) {
  const ya = await facturaDeCita(citaId);
  if (ya && ya.estado !== 'borrador') {
    // flu-1 / H4: la factura quedó emitida con saldo (su cobro se anuló o falló): se cobra ese saldo, no se devuelve sin cobrar
    if (['emitida', 'parcial'].includes(ya.estado)) {
      const sal = (await uno<{ s: number }>(`SELECT (total - acreditado - pagado)::float AS s FROM ventas.documentos WHERE id = :id`, { id: ya.id }))?.s ?? 0;
      if (sal > 0) await cobrarVenta(q, { id: ya.id, monto: sal, metodo: metodoDe(metodoNombre), referencia: `Cita #${citaId}` }, p);
      return { ...ya, estado: 'pagada', nueva: false };
    }
    return { ...ya, nueva: false };
  }
  const c = await uno<{ paciente_id: number | null; nombre: string; cedula: string; email: string; telefono: string; estudio: string; item_id: number | null; final: number }>(`SELECT
      paciente_id::int AS paciente_id, btrim(coalesce(paciente_nombre, '') || ' ' || coalesce(paciente_apellido, '')) AS nombre, coalesce(cedula_pasaporte, '') AS cedula,
      coalesce(email, '') AS email, coalesce(telefono, '') AS telefono, coalesce(estudio, 'Consulta') AS estudio, item_id::int AS item_id, coalesce(costo_final, 0)::float AS final
    FROM agenda.citas WHERE id = :id AND deleted_at IS NULL`, { id: citaId });
  if (!c) throw err('Cita no encontrada.', 404, 'no_encontrado');
  if (!(c.final > 0)) throw err('La cita no tiene costo: no hay nada que facturar.');
  const est = await sel<{ item_id: number | null; estudio: string; costo: number }>(`SELECT item_id::int AS item_id, coalesce(estudio, 'Estudio') AS estudio, coalesce(costo, 0)::float AS costo
    FROM agenda.cita_estudios WHERE cita_id = :id AND deleted_at IS NULL ORDER BY orden, id`, { id: citaId });
  const base = est.length ? est : [{ item_id: c.item_id, estudio: c.estudio, costo: c.final }];
  // flu-1 / H5: el descuento de la cita se reparte en montos y la última línea absorbe los centavos: la factura suma EXACTO el costo final
  const bruto = base.reduce((a, x) => a + x.costo, 0), factor = bruto > c.final && bruto > 0 ? c.final / bruto : 1;
  const precios = base.map((x) => redondear2(x.costo * factor));
  if (factor !== 1) precios[precios.length - 1] = redondear2(precios[precios.length - 1]! + c.final - precios.reduce((a, x) => a + x, 0));
  const lineas = base.map((x, k) => ({ item_id: x.item_id, descripcion: factor !== 1 ? `${x.estudio} (con descuento)` : x.estudio, cantidad: 1, precio: precios[k]!,
    descuento_pct: 0, impuesto_id: null, impuesto_tasa: 0 }));
  const cliente = c.paciente_id ? { tipo: 'paciente', id: c.paciente_id, nombre: c.nombre, rnc: c.cedula, correo: c.email, telefono: c.telefono } : { tipo: 'final', nombre: c.nombre || 'Consumidor final', rnc: c.cedula, correo: c.email, telefono: c.telefono };
  const g = ya ?? (await guardarVenta(q, { tipo: 'factura', cliente, lineas, cita_id: citaId, notas: `Cita #${citaId}` }, p));
  const e = await emitirVenta(q, g.id, p);
  const doc = (await uno<{ total: number }>(`SELECT total::float AS total FROM ventas.documentos WHERE id = :id`, { id: g.id }))!;
  await cobrarVenta(q, { id: g.id, monto: doc.total, metodo: metodoDe(metodoNombre), referencia: `Cita #${citaId}` }, p);
  return { id: g.id, numero: e.numero, ncf: e.ncf, estado: 'pagada', nueva: true };
}
