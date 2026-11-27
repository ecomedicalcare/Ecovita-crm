import { sel, uno, type Cliente } from '@/lib/pg';
import { cfgTexto } from '../../acceso/config';
import type { DatosEcf } from './xml';

/**
 * Los datos del e-CF de un documento de Ventas (fin-5c1): el emisor (Mi empresa y Perfil tributario), el comprador, las
 * líneas con su ITBIS y si son bien o servicio (el tipo del ítem), la moneda y la fecha de vencimiento de la secuencia.
 */
export async function datosEcfDe(c: Cliente, id: number): Promise<DatosEcf & { total: number }> {
  const d = await uno<{ ncf: string; codigo: string; fecha: string; vence: string | null; numero: string; rnc: string; nombre: string; correo: string; moneda: string; tasa: number;
    vence_sec: string | null; total: number }>(`SELECT coalesce(d.ncf, '') AS ncf, upper(coalesce(t.codigo, '')) AS codigo, to_char(d.fecha, 'YYYY-MM-DD') AS fecha,
      to_char(d.vence, 'YYYY-MM-DD') AS vence, coalesce(d.numero, '') AS numero, coalesce(d.cliente_rnc, '') AS rnc, coalesce(d.cliente_nombre, '') AS nombre,
      coalesce(d.cliente_correo, '') AS correo, d.moneda, coalesce(nullif(d.tasa_cambio, 0), 1)::float AS tasa, to_char(s.vence_el, 'YYYY-MM-DD') AS vence_sec, d.total::float AS total
    FROM ventas.documentos d LEFT JOIN finanzas.ncf_tipos t ON t.id = d.ncf_tipo_id LEFT JOIN finanzas.ncf_secuencias s ON s.id = d.secuencia_id
    WHERE d.id = :id`, { id }, c);
  if (!d) throw new Error('El documento no existe.');
  if (!/^E\d{2}$/.test(d.codigo) || !d.ncf.startsWith('E')) throw new Error('El documento no tiene un e-NCF (serie E).');
  const ls = await sel<{ nombre: string; cantidad: number; precio: number; descuento: number; tasa: number; itbis: number; tipo: string | null }>(`SELECT l.descripcion AS nombre,
      l.cantidad::float AS cantidad, l.precio::float AS precio, l.descuento::float AS descuento, l.impuesto_tasa::float AS tasa, l.impuesto::float AS itbis, i.tipo_item AS tipo
    FROM ventas.lineas l LEFT JOIN finanzas.items i ON i.id = l.item_id WHERE l.documento_id = :id ORDER BY l.orden, l.id`, { id }, c);
  // flu-2 / H3: la nota de crédito (E34) lleva el NCF que modifica, su fecha y el código (1 anula · 3 corrige montos)
  const o = await uno<{ ncf: string; fecha: string; cod: number }>(`SELECT o.ncf, to_char(o.fecha, 'YYYY-MM-DD') AS fecha, coalesce(n.codigo_modificacion, 3)::int AS cod FROM ventas.documentos n
    JOIN ventas.documentos o ON o.id = n.documento_origen_id WHERE n.id = :id AND n.tipo = 'nota_credito'`, { id }, c);
  const t = (k: string) => cfgTexto(k, '');
  return {
    tipo: d.codigo.slice(1), encf: d.ncf, venceSecuencia: d.vence_sec, fecha: d.fecha, limitePago: d.vence && d.vence > d.fecha ? d.vence : null, numeroInterno: d.numero,
    emisor: { rnc: (await t('clinic_rnc')).replace(/\D/g, ''), razon: await t('clinic_name'), comercial: await t('clinic_nombre_com'), direccion: await t('clinic_address'),
      telefono: await t('clinic_phone'), correo: await t('clinic_email'), web: await t('clinic_website'), actividad: await t('fis_actividad') },
    comprador: d.rnc || d.nombre ? { rnc: d.rnc, nombre: d.nombre === 'Consumidor final' && !d.rnc ? '' : d.nombre, correo: d.correo } : null,
    lineas: ls.map((l) => ({ nombre: l.nombre, cantidad: l.cantidad, precio: l.precio, descuento: l.descuento, tasa: l.tasa, exento: !(l.tasa > 0), servicio: l.tipo !== 'producto', itbis: l.itbis })),
    moneda: d.moneda || 'DOP', tasaCambio: d.tasa, total: d.total,
    referencia: o ? { ncf: o.ncf, fecha: o.fecha, codigo: (o.cod === 1 ? 1 : 3) as 1 | 3 } : null,
  };
}
