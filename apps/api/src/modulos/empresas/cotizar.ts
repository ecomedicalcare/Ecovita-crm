import type { DatosCotizar } from '@ecovita/shared';
import { documentoFiscal, precioPorVolumen } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { sel, tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { guardarVenta } from '../ventas/guardar';
import type { Quien } from './acceso';
import { permisosFin } from './finanzas';

/**
 * Cotizar a una empresa (empresas-5, plan-empresas §7): cada línea es un servicio (y tipo de examen) por la cantidad de
 * empleados; el precio sale del tarifario de la empresa (el de mayor «desde» que no pase la cantidad) o, si no hay
 * precio pactado, del catálogo. Se guarda como cotización de Ventas (mismo cálculo, numeración, PDF, envío y «convertir
 * en factura») a nombre del contacto de la empresa, que se crea o se enlaza si aún no existe.
 */
interface Emp { id: number; nombre: string; nc: string | null; rnc: string | null; tel: string | null; correo: string | null; dir: string | null; pc: string | null }

/** El contacto (cliente) de la empresa en finanzas.contactos: el suyo, uno con su RNC o nombre sin empresa, o uno nuevo. */
export async function contactoDeEmpresa(empresa: number, uid: number, t: Cliente) {
  const ya = await uno<{ id: number }>('SELECT id::int FROM finanzas.contactos WHERE empresa_id = :e AND deleted_at IS NULL', { e: empresa }, t);
  if (ya) return ya.id;
  const e = await uno<Emp>(`SELECT id::int, nombre, nombre_comercial AS nc, rnc, coalesce(telefono, contacto_telefono) AS tel,
      coalesce(email, contacto_email) AS correo, direccion AS dir, contacto_nombre AS pc FROM ocupacional.empresas WHERE id = :e AND deleted_at IS NULL`, { e: empresa }, t);
  if (!e) throw new HttpError(404, 'La empresa no existe.', 'no_encontrado');
  const doc = documentoFiscal(e.rnc ?? ''), rnc = doc.ok ? doc.formato : '';
  const otro = await uno<{ id: number }>(`SELECT id::int FROM finanzas.contactos WHERE deleted_at IS NULL AND empresa_id IS NULL AND (
      (:rnc <> '' AND regexp_replace(coalesce(rnc, ''), '\\D', '', 'g') = regexp_replace(:rnc, '\\D', '', 'g')) OR lower(sistema.sin_tildes(btrim(nombre))) = lower(sistema.sin_tildes(btrim(:n)))) LIMIT 1`,
  { rnc, n: e.nombre }, t);
  if (otro) {
    await uno(`UPDATE finanzas.contactos SET empresa_id = :e, tipo = CASE WHEN tipo = 'proveedor' THEN 'ambos' ELSE tipo END WHERE id = :id RETURNING id`, { e: empresa, id: otro.id }, t);
    return otro.id;
  }
  return (await uno<{ id: number }>(`INSERT INTO finanzas.contactos (tipo, persona, nombre, nombre_comercial, rnc, telefono, correo, direccion, persona_contacto, tipo_ncf, empresa_id, creado_por)
    VALUES ('cliente', 'juridica', :n, :nc, :rnc, :tel, :correo, :dir, :pc, :ncf, :e, :u) RETURNING id::int`,
  { n: e.nombre, nc: e.nc, rnc: rnc || null, tel: e.tel, correo: e.correo, dir: e.dir, pc: e.pc, ncf: rnc ? 'B01' : null, e: empresa, u: uid }, t))!.id;
}

export async function cotizarEmpresa(q: Quien, empresa: number, d: DatosCotizar, p: Peticion) {
  if (!permisosFin(q).cotizar) throw new HttpError(403, 'Para cotizar necesitas crear facturas.', 'sin_permiso');
  const contacto = await tx((t) => contactoDeEmpresa(empresa, q.uid, t));
  const c = await uno<{ nombre: string; rnc: string | null; correo: string | null; tel: string | null }>(`SELECT nombre, rnc, correo, telefono AS tel FROM finanzas.contactos WHERE id = :c`, { c: contacto });
  const ids = [...new Set(d.lineas.map((l) => l.item_id))];
  const items = new Map((await sel<{ id: number; nombre: string; precio: number; itbis: number }>(`SELECT id::int, nombre, coalesce(precio, 0)::float AS precio,
      coalesce(itbis_pct, 0)::float AS itbis FROM finanzas.items WHERE id = ANY(:ids::bigint[]) AND deleted_at IS NULL`, { ids })).map((x) => [x.id, x]));
  const tarifas = await sel<{ item_id: number; tipo: string; desde: number; precio: number }>(`SELECT item_id::int, coalesce(tipo_examen, '') AS tipo, desde, precio::float AS precio
    FROM ocupacional.tarifario WHERE empresa_id = :e AND deleted_at IS NULL AND item_id = ANY(:ids::bigint[])`, { e: empresa, ids });
  const tipos = new Map((await sel<{ clave: string; nombre: string }>('SELECT clave, nombre FROM ocupacional.tipos_examen')).map((x) => [x.clave, x.nombre]));
  const impuestos = await sel<{ id: number; tasa: number }>(`SELECT id::int, tasa::float AS tasa FROM finanzas.impuestos WHERE deleted_at IS NULL AND activo
    AND aplica_a IN ('ventas', 'ambos') AND tipo NOT IN ('ret_itbis', 'ret_isr') ORDER BY orden`);
  const lineas = d.lineas.map((l) => {
    const it = items.get(l.item_id);
    if (!it) throw new HttpError(422, 'Algún servicio ya no está en el catálogo.', 'validacion');
    if (l.tipo_examen && !tipos.has(l.tipo_examen)) throw new HttpError(422, 'Ese tipo de examen no existe.', 'validacion');
    // Primero el precio pactado para ese tipo de examen; si no hay, el del servicio sin tipo; si no, el del catálogo
    const propias = tarifas.filter((x) => x.item_id === l.item_id && x.tipo === l.tipo_examen);
    const generales = tarifas.filter((x) => x.item_id === l.item_id && x.tipo === '');
    const precio = precioPorVolumen(propias, l.cantidad) ?? precioPorVolumen(generales, l.cantidad) ?? it.precio;
    const imp = it.itbis > 0 ? impuestos.find((x) => x.tasa === it.itbis) : undefined;
    return { item_id: it.id, descripcion: `${it.nombre}${l.tipo_examen ? ` · ${tipos.get(l.tipo_examen)}` : ''}`, cantidad: l.cantidad, precio,
      descuento_pct: 0, impuesto_id: imp?.id ?? null, impuesto_tasa: imp ? it.itbis : 0 };
  });
  const r = await guardarVenta(q, { tipo: 'cotizacion', cliente: { tipo: 'contacto', id: contacto, nombre: c?.nombre, rnc: c?.rnc ?? '', correo: c?.correo ?? '', telefono: c?.tel ?? '' },
    lineas, notas: d.notas }, p);
  return { id: r.id, msg: 'Cotización creada. Ábrela para descargar el PDF o enviarla.' };
}
