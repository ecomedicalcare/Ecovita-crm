import type { DatosCotizar } from '@ecovita/shared';
import { documentoFiscal } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { guardarVenta } from '../ventas/guardar';
import type { Quien } from './acceso';
import { armarLineas } from './lineas';
import { permisosFin } from './finanzas';

/**
 * Cotizar a una empresa (empresas-5, plan-empresas §7): cada línea es un servicio (y tipo de examen) por la cantidad de
 * empleados; el precio sale del tarifario de la empresa (`armarLineas`, el mismo cálculo que la factura consolidada).
 * Se guarda como cotización de Ventas (numeración, PDF, envío y «convertir en factura») a nombre del contacto de la
 * empresa, que se crea o se enlaza si aún no existe.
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
  const lineas = await armarLineas(empresa, d.lineas);
  const r = await guardarVenta(q, { tipo: 'cotizacion', cliente: { tipo: 'contacto', id: contacto, nombre: c?.nombre, rnc: c?.rnc ?? '', correo: c?.correo ?? '', telefono: c?.tel ?? '' },
    lineas, notas: d.notas }, p);
  return { id: r.id, msg: 'Cotización creada. Ábrela para descargar el PDF o enviarla.' };
}
