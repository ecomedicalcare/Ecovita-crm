import { anotar } from '@/lib/http';
import { envioDe } from '../fiscal/ecf/documento';
import { type CeldaPulso, calcularTotales, documentoFiscal, type ClienteVenta, type DocVenta, type DocVentaFila, type PaginaVentas, type VistaVentas, veTotales } from '@ecovita/shared';
import { num, sel, uno } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';
import { buscarPadronSin } from '../fiscal/padron';
import { buscarPaciente } from '../pacientes/buscar';
import { HOY, err, exigir, type Quien } from './comun';

/** Lectura de Ventas (fin-4a): lista con pulso y vistas, un documento con líneas y cobros, y la búsqueda de clientes e ítems. */
const FILA = `d.id::int AS id, d.public_id::text AS "publicId", d.tipo, CASE WHEN d.estado IN ('emitida', 'parcial') AND d.vence < ${HOY} THEN 'vencida' ELSE d.estado END AS estado,
  coalesce(d.numero, 'Borrador') AS numero, coalesce(d.ncf, '') AS ncf, d.cliente_nombre, coalesce(d.cliente_rnc, '') AS cliente_rnc, d.fecha::text AS fecha, d.vence::text AS vence,
  d.total::float AS total, d.pagado::float AS pagado, (CASE WHEN d.tipo = 'factura' THEN d.total - d.acreditado - d.pagado ELSE 0 END)::float AS saldo, d.moneda, (SELECT count(*)::int FROM ventas.lineas l WHERE l.documento_id = d.id) AS items`;
const VISTA: Record<VistaVentas, string> = {
  facturas: `d.tipo = 'factura' AND d.estado NOT IN ('borrador', 'anulada')`, por_cobrar: `d.tipo = 'factura' AND d.estado IN ('emitida', 'parcial')`,
  cotizaciones: `d.tipo = 'cotizacion'`, notas: `d.tipo = 'nota_credito'`, borradores: `d.estado = 'borrador' AND d.tipo <> 'cotizacion'`, anuladas: `d.estado = 'anulada'`,
};
const POR_PAG = 25;

export async function listarVentas(q: Quien, sp: URLSearchParams): Promise<PaginaVentas> {
  exigir(q, 'puede_ver_facturas', 'No tienes permiso para ver las facturas.');
  const v = (Object.keys(VISTA) as VistaVentas[]).includes(sp.get('vista') as VistaVentas) ? sp.get('vista') as VistaVentas : 'facturas';
  const t = (sp.get('q') ?? '').trim().slice(0, 80), page = Math.max(1, Number(sp.get('p')) || 1);
  const busca = t ? `AND (sistema.sin_tildes(d.cliente_nombre || ' ' || coalesce(d.numero, '') || ' ' || coalesce(d.ncf, '')) ILIKE '%' || sistema.sin_tildes(:t) || '%'
    OR regexp_replace(coalesce(d.cliente_rnc, ''), '\\D', '', 'g') LIKE '%' || nullif(regexp_replace(:t, '\\D', '', 'g'), '') || '%')` : '';
  const base = `FROM ventas.documentos d WHERE d.deleted_at IS NULL`;
  // Filtro de las cifras del pulso: «Facturado este mes» (?filtro=mes) y «Vencido» (?filtro=vencidas). Las pestañas siguen contando todo.
  const filtro = sp.get('filtro') === 'mes' ? `AND d.fecha >= date_trunc('month', ${HOY})` : sp.get('filtro') === 'vencidas' ? `AND d.vence < ${HOY}` : '';
  const total = await num(`SELECT count(*) ${base} AND ${VISTA[v]} ${filtro} ${busca}`, { t });
  const items = await sel<DocVentaFila>(`SELECT ${FILA} ${base} AND ${VISTA[v]} ${filtro} ${busca} ORDER BY d.fecha DESC, d.id DESC LIMIT ${POR_PAG} OFFSET :o`, { t, o: (page - 1) * POR_PAG });
  const cuenta = await sel<{ k: VistaVentas; n: number }>((Object.entries(VISTA) as [VistaVentas, string][]).map(([k, w]) => `SELECT '${k}' AS k, count(*)::int AS n ${base} AND ${w}`).join(' UNION ALL '));
  return { items, total, page, pages: Math.max(1, Math.ceil(total / POR_PAG)), vistas: Object.fromEntries(cuenta.map((x) => [x.k, x.n])) as Record<VistaVentas, number>,
    celdas: veTotales(q.claims.permisos, q.claims.rol) ? await celdasVentas() : null };
}

/** Pulso de Ventas al estilo del CRM: cifra grande y sus datos (cuántas, hoy, vencidas, cotizaciones abiertas). */
async function celdasVentas(): Promise<CeldaPulso[]> {
  const mes = `date_trunc('month', ${HOY})`;
  const p = (await uno<{ facturadoMes: number; cobradoMes: number; porCobrar: number; vencido: number; facturasMes: number }>(`SELECT
      coalesce(sum(total) FILTER (WHERE tipo = 'factura' AND estado NOT IN ('borrador', 'anulada') AND fecha >= ${mes}), 0)::float AS "facturadoMes",
      count(*) FILTER (WHERE tipo = 'factura' AND estado NOT IN ('borrador', 'anulada') AND fecha >= ${mes})::int AS "facturasMes",
      coalesce(sum(total - acreditado - pagado) FILTER (WHERE tipo = 'factura' AND estado IN ('emitida', 'parcial')), 0)::float AS "porCobrar",
      coalesce(sum(total - acreditado - pagado) FILTER (WHERE tipo = 'factura' AND estado IN ('emitida', 'parcial') AND vence < ${HOY}), 0)::float AS vencido,
      (SELECT coalesce(sum(c.monto), 0)::float FROM ventas.cobros c WHERE c.anulado_en IS NULL AND c.fecha >= ${mes}) AS "cobradoMes"
    FROM ventas.documentos d WHERE d.deleted_at IS NULL`))!;
  const x = (await uno<{ hoy: number; recibos: number; pc_n: number; venc_n: number; cot_n: number; cot: number }>(`SELECT
      coalesce(sum(total) FILTER (WHERE tipo = 'factura' AND estado NOT IN ('borrador', 'anulada') AND fecha = ${HOY}), 0)::float AS hoy,
      (SELECT count(*)::int FROM ventas.cobros c WHERE c.anulado_en IS NULL AND c.fecha >= date_trunc('month', ${HOY})) AS recibos,
      count(*) FILTER (WHERE tipo = 'factura' AND estado IN ('emitida', 'parcial'))::int AS pc_n,
      count(*) FILTER (WHERE tipo = 'factura' AND estado IN ('emitida', 'parcial') AND vence < ${HOY})::int AS venc_n,
      count(*) FILTER (WHERE tipo = 'cotizacion' AND estado = 'emitida')::int AS cot_n,
      coalesce(sum(total) FILTER (WHERE tipo = 'cotizacion' AND estado = 'emitida'), 0)::float AS cot
    FROM ventas.documentos WHERE deleted_at IS NULL`))!;
  const n = (k: number, a: string, b: string) => `${k} ${k === 1 ? a : b}`, rd = (v: number) => `RD$ ${v.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return [
    { clave: 'facturado', etiqueta: 'Facturado este mes', icono: 'trending-up', valor: p.facturadoMes, ruta: '/ventas?filtro=mes',
      datos: [{ texto: n(p.facturasMes, 'factura', 'facturas'), icono: 'receipt-text' }, ...(x.hoy ? [{ texto: `Hoy ${rd(x.hoy)}`, tono: 'ok' as const }] : [])] },
    { clave: 'cobrado', etiqueta: 'Cobrado este mes', icono: 'hand-coins', valor: p.cobradoMes, ruta: '/ventas/caja', datos: [{ texto: n(x.recibos, 'recibo', 'recibos'), icono: 'receipt' }] },
    { clave: 'por_cobrar', etiqueta: 'Por cobrar', icono: 'hourglass', valor: p.porCobrar, ruta: '/ventas?vista=por_cobrar',
      datos: [{ texto: x.pc_n ? n(x.pc_n, 'factura abierta', 'facturas abiertas') : 'Todo cobrado', tono: x.pc_n ? '' : 'ok' }, ...(x.cot_n ? [{ texto: `${n(x.cot_n, 'cotización', 'cotizaciones')} · ${rd(x.cot)}`, icono: 'file-pen-line' }] : [])] },
    { clave: 'vencido', etiqueta: 'Vencido', icono: 'triangle-alert', valor: p.vencido, ruta: '/ventas?vista=por_cobrar&filtro=vencidas',
      datos: [{ texto: x.venc_n ? `${n(x.venc_n, 'factura', 'facturas')} pasó su fecha` : 'Nada vencido', tono: x.venc_n ? 'danger' : 'ok' }] }];
}

export async function leerVenta(q: Quien, id: number): Promise<DocVenta> {
  exigir(q, 'puede_ver_facturas', 'No tienes permiso para ver las facturas.');
  return leerDoc(id);
}

/** Sin revisar permisos: solo para quien ya los revisó (o la validación pública por token). */
export async function leerDoc(id: number): Promise<DocVenta> {
  const d = await uno<Omit<DocVenta, 'lineas' | 'totales' | 'cobros' | 'envios' | 'notas_credito' | 'acreditables'>>(`SELECT ${FILA}, d.contacto_id::int AS contacto_id, d.paciente_id::int AS paciente_id,
      coalesce(d.cliente_correo, '') AS cliente_correo, coalesce(d.cliente_telefono, '') AS cliente_telefono, d.ncf_tipo_id::int AS ncf_tipo_id,
      coalesce((SELECT upper(t.codigo) FROM finanzas.ncf_tipos t WHERE t.id = d.ncf_tipo_id), '') AS ncf_tipo, coalesce(d.notas, '') AS notas, d.emitida_en::text AS emitida_en,
      coalesce(d.motivo_anulacion, '') AS motivo_anulacion, coalesce((SELECT o.numero FROM ventas.documentos o WHERE o.id = d.documento_origen_id), '') AS documento_origen,
      (SELECT o.public_id::text FROM ventas.documentos o WHERE o.id = d.documento_origen_id) AS "documentoOrigenPublicId",
      d.acreditado::float AS acreditado, d.documento_origen_id::int AS documento_origen_id, d.codigo_modificacion::int AS codigo_modificacion, d.cita_id::int AS cita_id, d.paciente_atendido_id::int AS paciente_atendido_id,
      coalesce((SELECT btrim(p.nombre || ' ' || coalesce(p.apellido, '')) FROM clinico.pacientes p WHERE p.id = d.paciente_atendido_id), '') AS paciente_atendido,
      coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = coalesce(d.emitida_por, d.creado_por)), '') AS por, coalesce(d.token, '') AS token,
      d.vendedor_id::int AS vendedor_id, coalesce(d.vendedor_nombre, '') AS vendedor, coalesce(d.vendedor_tipo, '') AS vendedor_tipo, d.sucursal_id::int AS sucursal_id,
      coalesce(d.sucursal_nombre, '') AS sucursal, coalesce(su.direccion, '') AS sucursal_direccion, coalesce(su.telefono, '') AS sucursal_telefono,
      coalesce(d.aceptada_nombre, '') AS aceptada_nombre, to_char(d.aceptada_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS aceptada_en
    FROM ventas.documentos d LEFT JOIN finanzas.sucursales su ON su.id = d.sucursal_id WHERE d.id = :id AND d.deleted_at IS NULL`, { id });
  if (!d) throw err('Ese documento ya no existe.', 404, 'no_encontrado');
  const ls = await sel<{ item_id: number | null; descripcion: string; cantidad: number; precio: number; descuento_pct: number; impuesto_id: number | null; impuesto_tasa: number;
    medico_id: number | null; cita: boolean }>(`SELECT item_id::int AS item_id,
      descripcion, cantidad::float AS cantidad, precio::float AS precio, descuento_pct::float AS descuento_pct, impuesto_id::int AS impuesto_id, impuesto_tasa::float AS impuesto_tasa,
      medico_id::int AS medico_id, coalesce((SELECT i.requiere_cita FROM finanzas.items i WHERE i.id = item_id), false) AS cita
    FROM ventas.lineas WHERE documento_id = :id ORDER BY orden, id`, { id });
  const cobros = await sel<DocVenta['cobros'][number]>(`SELECT c.id::int AS id, c.public_id::text AS "publicId", c.numero, c.fecha::text AS fecha, c.monto::float AS monto, c.metodo, coalesce(c.referencia, '') AS referencia,
      coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = c.creado_por), '') AS por, c.anulado_en IS NOT NULL AS anulado,
      c.monto < 0 AS devolucion FROM ventas.cobros c WHERE c.documento_id = :id ORDER BY c.fecha`, { id });
  const envios = await sel<DocVenta['envios'][number]>(`SELECT e.canal, e.destino, e.ok, coalesce(e.detalle, '') AS detalle, e.creado_en::text AS fecha,
      coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = e.creado_por), '') AS por
    FROM ventas.envios e WHERE e.documento_id = :id ORDER BY e.creado_en DESC LIMIT 10`, { id });
  const { lineas, totales } = calcularTotales(ls);
  return { ...d, lineas, totales, cobros, envios, ecf: d.ncf.startsWith('E') ? await envioDe(id) : null, ...(await notasDe(id, d.tipo)) };
}

/** Clientes para la factura: contactos (clientes) y pacientes, por nombre, RNC o cédula. */
export async function buscarClientes(q: Quien, t0: string): Promise<ClienteVenta[]> {
  exigir(q, 'puede_ver_facturas', 'No tienes permiso para facturar.');
  const t = t0.trim().slice(0, 60);
  const bp = t.length < 2 ? null : buscarPaciente(t);
  if (!bp) return [];
  const w = `'%' || sistema.sin_tildes(:t) || '%'`, dig = `nullif(regexp_replace(:t, '\\D', '', 'g'), '')`;
  const c = await sel<ClienteVenta>(`SELECT 'contacto' AS tipo, c.id::int AS id, c.nombre, coalesce(c.rnc, '') AS rnc, coalesce(c.correo, '') AS correo, coalesce(c.telefono, '') AS telefono,
      coalesce(c.tipo_ncf, '') AS tipo_ncf, c.dias_credito, c.paciente_id::int AS paciente_id FROM finanzas.contactos c WHERE c.deleted_at IS NULL AND c.activo AND c.tipo IN ('cliente', 'ambos')
      AND (sistema.sin_tildes(c.nombre || ' ' || coalesce(c.nombre_comercial, '')) ILIKE ${w} OR regexp_replace(coalesce(c.rnc, ''), '\\D', '', 'g') LIKE '%' || ${dig} || '%') ORDER BY c.nombre LIMIT 8`, { t });
  const p = await sel<ClienteVenta>(`SELECT 'paciente' AS tipo, p.id::int AS id, btrim(p.nombre || ' ' || p.apellido) AS nombre, coalesce(p.cedula, '') AS rnc, coalesce(p.email, '') AS correo,
      coalesce(p.telefono, '') AS telefono, '' AS tipo_ncf, 0 AS dias_credito FROM clinico.pacientes p WHERE p.deleted_at IS NULL
      AND NOT EXISTS (SELECT 1 FROM finanzas.contactos c WHERE c.paciente_id = p.id AND c.deleted_at IS NULL)
      AND ${bp.sql} ORDER BY p.nombre LIMIT 8`, bp.r);
  // Del padrón de la DGII (fin-5a): empresas que aún no son contactos, con su razón social oficial
  const ya = new Set([...c, ...p].map((x) => x.rnc.replace(/\D/g, '')));
  const d = c.length + p.length >= 10 ? [] : (await buscarPadronSin(t, 5)).filter((x) => !ya.has(x.rnc)).map((x): ClienteVenta => ({ tipo: 'padron', id: null, nombre: x.nombre,
    rnc: documentoFiscal(x.rnc).formato || x.rnc, correo: '', telefono: '', tipo_ncf: '', dias_credito: 0 }));
  return [...c, ...p, ...d];
}

/** Ítems para las líneas (precio e ITBIS del catálogo) y los impuestos de ventas. */
export async function catalogoVentas(q: Quien, t0: string) {
  exigir(q, 'puede_ver_facturas', 'No tienes permiso para facturar.');
  const t = t0.trim().slice(0, 60);
  const items = await sel<{ id: number; codigo: string; nombre: string; precio: number; itbis: number; tipo: string; cita: boolean }>(`SELECT i.id::int AS id, coalesce(i.codigo, '') AS codigo, i.nombre,
      coalesce(i.precio, 0)::float AS precio, coalesce(i.itbis_pct, 0)::float AS itbis, coalesce(i.tipo_item, 'servicio') AS tipo, i.requiere_cita AS cita FROM finanzas.items i
    WHERE i.deleted_at IS NULL AND coalesce(i.activo, true) AND coalesce(i.estatus, 'activo') <> 'inactivo'
      AND (:t = '' OR sistema.sin_tildes(i.nombre || ' ' || coalesce(i.codigo, '')) ILIKE '%' || sistema.sin_tildes(:t) || '%') ORDER BY i.nombre LIMIT 12`, { t });
  const impuestos = await sel<{ id: number; nombre: string; tasa: number; pred: boolean }>(`SELECT id::int AS id, nombre, tasa::float AS tasa, predeterminado_ventas AS pred FROM finanzas.impuestos
    WHERE deleted_at IS NULL AND activo AND aplica_a IN ('ventas', 'ambos') AND tipo NOT IN ('ret_itbis', 'ret_isr') ORDER BY orden`);
  const ecf = (await cfgTexto('ecf_modo', 'papel')) === 'electronico';
  const tipos = await sel<{ id: number; codigo: string; nombre: string; uso: string }>(`SELECT id::int AS id, upper(codigo) AS codigo, coalesce(nombre, '') AS nombre, uso FROM finanzas.ncf_tipos
    WHERE deleted_at IS NULL AND coalesce(activo, false) AND electronico = :ecf AND uso = 'ventas' ORDER BY orden`, { ecf });
  // ag-4: los médicos para el estudio de cada línea (crea su cita y cuenta en su producción)
  const medicos = await sel<{ id: number; nombre: string }>(`SELECT id::int AS id, btrim(coalesce(nombre, '') || ' ' || coalesce(apellido, '')) AS nombre FROM clinico.medicos
    WHERE deleted_at IS NULL AND coalesce(activo, true) ORDER BY nombre`).catch(anotar('ventas/medicos', [] as { id: number; nombre: string }[]));
  return { items, impuestos, tipos, medicos };
}

/** Un paciente como cliente (Nueva factura desde su ficha: /ventas/nueva?paciente=ID). Si ya es contacto, el contacto. */
export async function clientePaciente(q: Quien, id: number): Promise<ClienteVenta | null> {
  exigir(q, 'puede_ver_facturas', 'No tienes permiso para facturar.');
  return (await uno<ClienteVenta>(`SELECT CASE WHEN c.id IS NULL THEN 'paciente' ELSE 'contacto' END AS tipo, coalesce(c.id, p.id)::int AS id,
      coalesce(c.nombre, btrim(p.nombre || ' ' || p.apellido)) AS nombre, coalesce(c.rnc, p.cedula, '') AS rnc, coalesce(c.correo, p.email, '') AS correo,
      coalesce(c.telefono, p.telefono, '') AS telefono, coalesce(c.tipo_ncf, '') AS tipo_ncf, coalesce(c.dias_credito, 0) AS dias_credito, p.id::int AS paciente_id
    FROM clinico.pacientes p LEFT JOIN finanzas.contactos c ON c.paciente_id = p.id AND c.deleted_at IS NULL WHERE p.id = :id AND p.deleted_at IS NULL`, { id })) ?? null;
}

/** flu-2 / H3: notas de crédito de una factura (o la factura de una nota) y lo que de cada línea queda por acreditar. */
async function notasDe(id: number, tipo: string): Promise<Pick<DocVenta, 'notas_credito' | 'acreditables'>> {
  const nota = tipo === 'nota_credito';
  const notas_credito = await sel<DocVenta['notas_credito'][number]>(`SELECT n.id::int AS id, n.public_id::text AS "publicId", coalesce(n.numero, '') AS numero, coalesce(n.ncf, '') AS ncf, n.fecha::text AS fecha,
      n.total::float AS total, coalesce(n.notas, '') AS motivo FROM ventas.documentos n
    WHERE ${nota ? 'n.id = (SELECT documento_origen_id FROM ventas.documentos WHERE id = :id)' : "n.documento_origen_id = :id AND n.tipo = 'nota_credito'"} AND n.deleted_at IS NULL
      AND n.estado <> 'anulada' ORDER BY n.id`, { id });
  if (tipo !== 'factura') return { notas_credito, acreditables: [] };
  const ya = (que: string) => `coalesce((SELECT sum(${que}) FROM ventas.lineas x JOIN ventas.documentos n ON n.id = x.documento_id WHERE x.linea_origen_id = l.id
    AND n.estado <> 'anulada' AND n.deleted_at IS NULL), 0)`;
  const acreditables = await sel<DocVenta['acreditables'][number]>(`SELECT l.id::int AS id, l.descripcion, l.cantidad::float AS cantidad,
      (l.cantidad - ${ya('x.cantidad) FILTER (WHERE NOT x.por_monto')})::float AS queda, (l.total - ${ya('x.total')})::float AS queda_monto,
      l.precio::float AS precio, l.descuento_pct::float AS descuento_pct, l.total::float AS total, l.impuesto_tasa::float AS impuesto_tasa, coalesce(i.tipo_item = 'producto', false) AS producto,
      EXISTS (SELECT 1 FROM inventario.insumos_estudio x WHERE x.item_id = l.item_id AND x.deleted_at IS NULL) AS insumos
    FROM ventas.lineas l LEFT JOIN finanzas.items i ON i.id = l.item_id WHERE l.documento_id = :id ORDER BY l.orden, l.id`, { id });
  return { notas_credito, acreditables };
}
