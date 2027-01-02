import { documentoFiscal } from '@ecovita/shared';
import { ej, sel, tx, uno } from '@/lib/pg';
import { volverDeLaPapelera } from '@/lib/borrado';
import { HttpError } from '@/lib/http';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { FILA, cfgContactos, exigir, type Quien } from './contactos';
import { exigirLimite } from './credito';

/**
 * Escrituras de Contactos (fin-3): guardar con el RNC / cédula validados por su dígito verificador (un RNC malo no se
 * acepta; una cédula vieja que no cuadra se acepta si se confirma), sin duplicar nombre ni documento; activar / desactivar,
 * eliminar (borrado lógico, solo si no tiene artículos ni órdenes) e importar las empresas de Salud ocupacional como clientes.
 */
const err = (m: string, st = 400, c = 'validacion') => new HttpError(st, m, c);
const s = (v: unknown) => (v == null ? '' : String(v));
const tx1 = (v: unknown, n: number) => s(v).trim().slice(0, n);

export async function guardarContacto(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, true);
  const id = Number(i.id) || 0, nombre = tx1(i.nombre, 150);
  if (!nombre) throw err('Escribe el nombre o la razón social.');
  const tipo = ['cliente', 'proveedor', 'ambos'].includes(s(i.tipo)) ? s(i.tipo) : 'cliente', persona = s(i.persona) === 'fisica' ? 'fisica' : 'juridica';
  const doc = documentoFiscal(s(i.rnc)), cfg = await cfgContactos();
  // Reglas de Configuración › Maestros › Contactos: RNC obligatorio a proveedores (para el 606) y cédulas viejas que no cuadran
  if (cfg.rnc_proveedor && tipo !== 'cliente' && !doc.tipo) throw err('Escribe el RNC o la cédula del proveedor: la configuración lo pide para el reporte 606.');
  if (!doc.ok && doc.tipo === 'cedula' && !cfg.cedula_dudosa) throw err(`${doc.motivo}. La configuración no acepta cédulas que no cuadran.`);
  if (!doc.ok && (doc.tipo !== 'cedula' || !i.forzar)) throw err(`${doc.motivo}.${doc.tipo === 'cedula' ? ' Si la cédula es correcta (algunas antiguas no cuadran), confírmala.' : ''}`, 400, doc.tipo === 'cedula' ? 'cedula_dudosa' : 'validacion');
  const correo = tx1(i.correo, 150);
  if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) throw err('El correo no es válido.');
  const rnc = doc.formato;
  const dupNom = await uno<{ id: number }>(`SELECT id::int AS id FROM finanzas.contactos WHERE deleted_at IS NULL AND id <> :id AND lower(sistema.sin_tildes(btrim(nombre))) = lower(sistema.sin_tildes(btrim(:nombre))) LIMIT 1`, { id, nombre });
  if (dupNom) throw err(`Ya existe un contacto llamado «${nombre}».`, 409, 'duplicado');
  if (rnc) {
    const dupDoc = await uno<{ nombre: string }>(`SELECT nombre FROM finanzas.contactos WHERE deleted_at IS NULL AND id <> :id AND regexp_replace(coalesce(rnc, ''), '\\D', '', 'g') = regexp_replace(:rnc, '\\D', '', 'g') LIMIT 1`, { id, rnc });
    if (dupDoc) throw err(`Ese ${doc.tipo === 'cedula' ? 'número de cédula' : 'RNC'} ya es de «${dupDoc.nombre}».`, 409, 'duplicado');
  }
  const v = { tipo, persona, nombre, nc: tx1(i.nombre_comercial, 150), rnc, tel: tx1(i.telefono, 40), correo, dir: tx1(i.direccion, 300), pc: tx1(i.persona_contacto, 120),
    dias: Math.max(0, Math.min(365, Math.round(Number(i.dias_credito) || 0))), lim: Math.max(0, Math.min(1e11, Math.round((Number(i.limite_credito) || 0) * 100) / 100)),
    // Sin NCF elegido, un cliente nuevo toma el de la configuración (con RNC: crédito fiscal; sin RNC: consumidor final)
    ncf: /^[BE]\d{2}$/.test(s(i.tipo_ncf).toUpperCase()) ? s(i.tipo_ncf).toUpperCase() : !id && tipo !== 'proveedor' ? (doc.tipo === 'rnc' ? cfg.ncf_con_rnc : cfg.ncf_sin_rnc) : null, moneda: ['DOP', 'USD', 'EUR'].includes(s(i.moneda)) ? s(i.moneda) : cfg.moneda,
    notas: tx1(i.notas, 1000), activo: i.activo !== false, u: q.uid, id };
  const antes = id ? await uno(`SELECT ${FILA} FROM finanzas.contactos c WHERE c.id = :id AND c.deleted_at IS NULL`, { id }) : null;
  if (id && !antes) throw err('Ese contacto ya no existe.', 404, 'no_encontrado');
  exigirLimite(q, antes as { credito_aprobado?: boolean; limite_credito?: number } | null, v.lim); // fin-13f
  const r = id
    ? await uno<{ id: number }>(`UPDATE finanzas.contactos SET tipo = :tipo, persona = :persona, nombre = :nombre, nombre_comercial = :nc, rnc = :rnc, telefono = :tel, correo = :correo,
        direccion = :dir, persona_contacto = :pc, dias_credito = :dias, limite_credito = :lim, tipo_ncf = :ncf, moneda = :moneda, notas = :notas, activo = :activo WHERE id = :id RETURNING id::int AS id`, v)
    : await uno<{ id: number }>(`INSERT INTO finanzas.contactos (tipo, persona, nombre, nombre_comercial, rnc, telefono, correo, direccion, persona_contacto, dias_credito, limite_credito, tipo_ncf, moneda, notas, activo, creado_por)
        VALUES (:tipo, :persona, :nombre, :nc, :rnc, :tel, :correo, :dir, :pc, :dias, :lim, :ncf, :moneda, :notas, :activo, :u) RETURNING id::int AS id`, v);
  // El nombre escrito en los artículos de Inventario sigue al del contacto (compatibilidad con el CRM, que lee el texto)
  if (id) await ej(`UPDATE inventario.articulos SET proveedor = :nombre WHERE proveedor_id = :id`, { nombre, id });
  await registrarLog(q.uid, id ? 'editar_contacto' : 'crear_contacto', 'finanzas', `${id ? 'Editó' : 'Creó'} el contacto «${nombre}»`, p, { antes, nuevos: v, referencia: r!.id });
  return { mensaje: id ? 'Contacto actualizado.' : `Contacto «${nombre}» creado.`, id: r!.id };
}

export async function accionContacto(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, true);
  const id = Number(i.id) || 0, a = s(i.accion);
  const c = await uno<{ nombre: string; articulos: number; ordenes: number }>(`SELECT c.nombre, (SELECT count(*)::int FROM inventario.articulos a WHERE a.proveedor_id = c.id AND a.deleted_at IS NULL) AS articulos,
    (SELECT count(*)::int FROM compras.ordenes o WHERE o.proveedor_id = c.id AND o.deleted_at IS NULL) AS ordenes FROM finanzas.contactos c WHERE c.id = :id AND c.deleted_at IS NULL`, { id });
  if (!c) throw err('Ese contacto ya no existe.', 404, 'no_encontrado');
  let msg: string;
  if (a === 'activar' || a === 'desactivar') { await ej(`UPDATE finanzas.contactos SET activo = :on WHERE id = :id`, { on: a === 'activar', id }); msg = `«${c.nombre}» ${a === 'activar' ? 'activado' : 'desactivado: ya no se ofrece al facturar ni al comprar'}.`; }
  else if (a === 'eliminar') {
    if (c.articulos || c.ordenes) throw err(`«${c.nombre}» tiene ${c.articulos} artículo(s) y ${c.ordenes} orden(es) de compra: desactívalo en lugar de eliminarlo.`);
    await ej(`UPDATE finanzas.contactos SET deleted_at = now(), deleted_by = :u WHERE id = :id`, { u: q.uid, id }); msg = `«${c.nombre}» enviado a la papelera.`;
  } else throw err('Acción no reconocida.');
  await registrarLog(q.uid, `contacto_${a}`, 'finanzas', msg, p, { referencia: id });
  return { mensaje: msg };
}

/** Las empresas de Salud ocupacional pasan a ser clientes (o se enlazan con el contacto que ya tenga su RNC o su nombre). */
export async function importarEmpresas(q: Quien, p: Peticion) {
  exigir(q, true);
  const emp = await sel<{ id: number; nombre: string; nc: string | null; rnc: string | null; tel: string | null; correo: string | null; dir: string | null; pc: string | null }>(`SELECT e.id::int AS id, e.nombre,
      e.nombre_comercial AS nc, e.rnc, coalesce(e.telefono, e.contacto_telefono) AS tel, coalesce(e.email, e.contacto_email) AS correo, e.direccion AS dir, e.contacto_nombre AS pc
    FROM ocupacional.empresas e WHERE e.deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM finanzas.contactos c WHERE c.empresa_id = e.id AND c.deleted_at IS NULL)`);
  let nuevos = 0, enlazados = 0;
  await tx(async (t) => {
    for (const e of emp) {
      const doc = documentoFiscal(e.rnc ?? ''), rnc = doc.ok ? doc.formato : '';
      const ya = await uno<{ id: number }>(`SELECT id::int AS id FROM finanzas.contactos WHERE deleted_at IS NULL AND empresa_id IS NULL AND (
          (:rnc <> '' AND regexp_replace(coalesce(rnc, ''), '\\D', '', 'g') = regexp_replace(:rnc, '\\D', '', 'g')) OR lower(sistema.sin_tildes(btrim(nombre))) = lower(sistema.sin_tildes(btrim(:n)))) LIMIT 1`, { rnc, n: e.nombre }, t);
      if (ya) { await ej(`UPDATE finanzas.contactos SET empresa_id = :e, tipo = CASE WHEN tipo = 'proveedor' THEN 'ambos' ELSE tipo END WHERE id = :id`, { e: e.id, id: ya.id }, t); enlazados++; continue; }
      await ej(`INSERT INTO finanzas.contactos (tipo, persona, nombre, nombre_comercial, rnc, telefono, correo, direccion, persona_contacto, tipo_ncf, empresa_id, creado_por)
        VALUES ('cliente', 'juridica', :n, :nc, :rnc, :tel, :correo, :dir, :pc, :ncf, :e, :u)`,
      { n: e.nombre, nc: e.nc, rnc: rnc || null, tel: e.tel, correo: e.correo, dir: e.dir, pc: e.pc, ncf: rnc ? 'B01' : null, e: e.id, u: q.uid }, t);
      nuevos++;
    }
  });
  await registrarLog(q.uid, 'importar_empresas_contactos', 'finanzas', `Empresas como clientes: ${nuevos} nuevas, ${enlazados} enlazadas`, p);
  return { mensaje: emp.length ? `${nuevos} empresa(s) agregada(s) como clientes${enlazados ? ` y ${enlazados} enlazada(s) con un contacto que ya existía` : ''}.` : 'Todas las empresas ya eran clientes.' };
}

/** Restaurar desde la Papelera general (pap-2). Sin revisar permisos: los revisa quien llama. */
export async function devolverContacto(uid: number, id: number, p: Peticion) {
  if (!(await volverDeLaPapelera('finanzas.contactos', id))) return false;
  await registrarLog(uid, 'contacto_restaurar', 'finanzas', `Contacto #${id} de vuelta de la papelera`, p, { referencia: id });
  return true;
}
