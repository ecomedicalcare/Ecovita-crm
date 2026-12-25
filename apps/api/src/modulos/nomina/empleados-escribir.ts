import {
  bajaSchema, cedulaValida, dependienteSchema, empleadoSchema, formacionSchema, quitarFilaSchema, salarioSchema, type EmpleadoDatos,
} from '@ecovita/shared';
import { cifrar } from '@/lib/cifrado';
import { HttpError } from '@/lib/http';
import { ej, tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { duplicado, exigirEditar, idDe, validar, type Quien } from './comun';

/**
 * Escrituras de la ficha del empleado (nom-1): datos, salario con historial, baja y reingreso, dependientes y formación.
 * Todo pide puede_calcular_nomina y queda en la bitácora. El salario nunca se pisa: cada cambio es una fila con su
 * vigencia y su motivo. La cuenta del banco se guarda cifrada y en la bitácora no sale.
 */
const M = 'nomina';

/** Revisa que el cargo, el nivel, el departamento y el centro existan y que el nivel sea de ese cargo. */
async function revisarEnlaces(d: EmpleadoDatos, c?: Cliente) {
  if (d.nivel_id && !d.cargo_id) throw new HttpError(400, 'Elige el cargo antes del nivel.', 'nivel_id');
  const r = await uno<{ dep: boolean; car: boolean; niv: boolean; cen: boolean }>(`SELECT
      (:dep::bigint IS NULL OR EXISTS (SELECT 1 FROM nomina.departamentos WHERE id = :dep AND deleted_at IS NULL)) AS dep,
      (:car::bigint IS NULL OR EXISTS (SELECT 1 FROM nomina.cargos WHERE id = :car AND deleted_at IS NULL)) AS car,
      (:niv::bigint IS NULL OR EXISTS (SELECT 1 FROM nomina.cargo_niveles WHERE id = :niv AND cargo_id = :car AND deleted_at IS NULL)) AS niv,
      (:cen::bigint IS NULL OR EXISTS (SELECT 1 FROM nomina.centros_costo WHERE id = :cen AND deleted_at IS NULL)) AS cen`,
    { dep: d.departamento_id, car: d.cargo_id, niv: d.nivel_id, cen: d.centro_costo_id }, c);
  if (!r?.dep) throw new HttpError(400, 'El departamento ya no existe.', 'departamento_id');
  if (!r.car) throw new HttpError(400, 'El cargo ya no existe.', 'cargo_id');
  if (!r.niv) throw new HttpError(400, 'Ese nivel no es del cargo elegido.', 'nivel_id');
  if (!r.cen) throw new HttpError(400, 'El centro de costo ya no existe.', 'centro_costo_id');
}

/** Columnas de la ficha (sin la cuenta, que va aparte y cifrada). */
const valores = (d: EmpleadoDatos) => ({
  nom: d.nombres, ape: d.apellidos, doc: d.documento.replace(/\s+/g, '').toUpperCase(), sexo: d.sexo, nac: d.nacimiento,
  tel: d.telefono || null, cor: d.correo || null, dir: d.direccion || null, nss: d.nss || null, tipo: d.tipo, socio: d.socio,
  dep: d.departamento_id, car: d.cargo_id, niv: d.nivel_id, cen: d.centro_costo_id, usu: d.usuario_id, med: d.medico_id,
  ing: d.ingreso, fp: d.forma_pago, banco: d.banco || null, tc: d.tipo_cuenta, en: d.emergencia_nombre || null,
  et: d.emergencia_telefono || null, ep: d.emergencia_parentesco || null, notas: d.notas || null,
});

/** Lo que va a la bitácora al editar: el puesto y el pago, nunca los datos personales (cédula, NSS, contacto, notas). */
const puestoLog = (v: Record<string, unknown>, cta: unknown) => ({
  tipo: v.tipo, socio: v.socio, departamento_id: v.dep, cargo_id: v.car, nivel_id: v.niv, centro_costo_id: v.cen,
  usuario_id: v.usu, medico_id: v.med, ingreso: v.ing, forma_pago: v.fp, cuenta: cta ? 'cambiada' : undefined,
});

export async function guardarEmpleado(q: Quien, i: unknown, p: Peticion) {
  exigirEditar(q);
  const d = validar(empleadoSchema, i);
  const doc = d.documento.replace(/\D/g, '');
  if (doc.length === 11 && /^\d[\d-]+$/.test(d.documento) && cedulaValida(doc) === false)
    throw new HttpError(400, 'El dígito verificador de la cédula no coincide.', 'documento');
  const v = valores(d);
  const cta = d.cuenta.replace(/\D/g, '');
  try {
    return await tx(async (c) => {
      await revisarEnlaces(d, c);
      if (d.id) {
        const r = await uno<{ id: number }>(`UPDATE nomina.empleados SET nombres = :nom, apellidos = :ape, documento = :doc, sexo = :sexo,
            nacimiento = :nac, telefono = :tel, correo = :cor, direccion = :dir, nss = :nss, tipo = :tipo, socio = :socio,
            departamento_id = :dep, cargo_id = :car, nivel_id = :niv, centro_costo_id = :cen, usuario_id = :usu, medico_id = :med,
            ingreso = :ing, forma_pago = :fp, banco = :banco, tipo_cuenta = :tc, emergencia_nombre = :en, emergencia_telefono = :et,
            emergencia_parentesco = :ep, notas = :notas, codigo = coalesce(nullif(:cod, ''), codigo), actualizado_en = now()
          WHERE id = :id AND deleted_at IS NULL RETURNING id::int`, { ...v, cod: d.codigo, id: d.id }, c);
        if (!r) throw new HttpError(404, 'Ese empleado ya no existe: actualiza la lista.', 'no_encontrado');
        if (cta) await guardarCuenta(d.id, cta, c);
        await registrarLog(q.uid, 'editar', M, `Empleado «${d.nombres} ${d.apellidos}» actualizado`, p, { referencia: d.id, nuevos: puestoLog(v, cta) });
        return { id: d.id, mensaje: 'Empleado guardado.' };
      }
      const r = (await uno<{ id: number }>(`INSERT INTO nomina.empleados (codigo, nombres, apellidos, documento, sexo, nacimiento,
          telefono, correo, direccion, nss, tipo, socio, departamento_id, cargo_id, nivel_id, centro_costo_id, usuario_id, medico_id,
          ingreso, forma_pago, banco, tipo_cuenta, emergencia_nombre, emergencia_telefono, emergencia_parentesco, notas, creado_por)
        VALUES (coalesce(nullif(:cod, ''), 'E-' || lpad((SELECT coalesce(max(id), 0) + 1 FROM nomina.empleados)::text, 4, '0')), :nom, :ape, :doc,
          :sexo, :nac, :tel, :cor, :dir, :nss, :tipo, :socio, :dep, :car, :niv, :cen, :usu, :med, :ing, :fp, :banco, :tc, :en, :et,
          :ep, :notas, :uid) RETURNING id::int`, { ...v, cod: d.codigo, uid: q.uid }, c))!;
      if (cta) await guardarCuenta(r.id, cta, c);
      if (d.salario !== undefined) await ej(`INSERT INTO nomina.salarios (empleado_id, monto, vigente_desde, motivo, creado_por)
        VALUES (:e, :m, :f, 'Salario de ingreso', :uid)`, { e: r.id, m: d.salario, f: d.ingreso, uid: q.uid }, c);
      await registrarLog(q.uid, 'crear', M, `Empleado «${d.nombres} ${d.apellidos}» creado`, p, { referencia: r.id });
      return { id: r.id, mensaje: 'Empleado creado.' };
    });
  } catch (e) {
    const det = String((e as { constraint?: string })?.constraint ?? '');
    if (det.includes('usuario')) duplicado(e, 'Ese usuario ya está enlazado con otro empleado.', 'usuario_id');
    if (det.includes('medico')) duplicado(e, 'Ese médico ya está enlazado con otro empleado.', 'medico_id');
    if (det.includes('codigo')) duplicado(e, 'Ya hay un empleado con ese código.', 'codigo');
    return duplicado(e, 'Ya hay un empleado con esa cédula o pasaporte.', 'documento');
  }
}

async function guardarCuenta(id: number, cta: string, c: Cliente) {
  await ej(`UPDATE nomina.empleados SET cuenta_cifrada = :b, cuenta_ultimos4 = :u WHERE id = :id`,
    { b: cifrar(Buffer.from(cta)), u: cta.slice(-4), id }, c);
}

export async function cambiarSalario(q: Quien, i: unknown, p: Peticion) {
  exigirEditar(q);
  const d = validar(salarioSchema, i);
  const e = await uno<{ nombre: string; ingreso: string }>(`SELECT nombres || ' ' || apellidos AS nombre, to_char(ingreso, 'YYYY-MM-DD') AS ingreso
    FROM nomina.empleados WHERE id = :id AND deleted_at IS NULL`, { id: d.empleado_id });
  if (!e) throw new HttpError(404, 'Ese empleado ya no existe: actualiza la lista.', 'no_encontrado');
  if (d.vigente_desde < e.ingreso) throw new HttpError(400, 'El salario no puede regir antes del ingreso.', 'vigente_desde');
  // Dos salarios el mismo día no tienen sentido: el segundo corrige al primero (p. ej. el de ingreso mal escrito).
  // La bitácora guarda el monto anterior. Cuando exista el cierre de nómina (nom-3), no se corrige lo ya pagado.
  const previo = await uno<{ monto: string }>(`SELECT monto FROM nomina.salarios WHERE empleado_id = :e AND vigente_desde = :f AND deleted_at IS NULL`,
    { e: d.empleado_id, f: d.vigente_desde });
  if (previo) {
    await ej(`UPDATE nomina.salarios SET monto = :m, motivo = :mo, creado_por = :uid WHERE empleado_id = :e AND vigente_desde = :f AND deleted_at IS NULL`,
      { e: d.empleado_id, m: d.monto, f: d.vigente_desde, mo: d.motivo, uid: q.uid });
  } else {
    try {
      await ej(`INSERT INTO nomina.salarios (empleado_id, monto, vigente_desde, motivo, creado_por) VALUES (:e, :m, :f, :mo, :uid)`,
        { e: d.empleado_id, m: d.monto, f: d.vigente_desde, mo: d.motivo, uid: q.uid });
    } catch (x) { duplicado(x, 'Ya hay un salario que rige desde esa fecha.', 'vigente_desde'); }
  }
  await registrarLog(q.uid, 'salario', M, `Salario de «${e.nombre}» desde ${d.vigente_desde}${previo ? ' (corrección)' : ''}: ${d.motivo}`, p,
    { referencia: d.empleado_id, nuevos: { monto: d.monto }, ...(previo ? { antes: { monto: Number(previo.monto) } } : {}) });
  return { mensaje: previo ? 'Salario corregido.' : 'Salario registrado.' };
}

export async function darBaja(q: Quien, i: unknown, p: Peticion) {
  exigirEditar(q);
  const d = validar(bajaSchema, i);
  const r = await uno<{ nombre: string }>(`UPDATE nomina.empleados SET estado = 'baja', salida = :s, motivo_salida = :m, actualizado_en = now()
    WHERE id = :id AND estado = 'activo' AND deleted_at IS NULL AND ingreso <= :s RETURNING nombres || ' ' || apellidos AS nombre`,
  { id: d.id, s: d.salida, m: d.motivo });
  if (!r) throw new HttpError(400, 'No se pudo dar de baja: el empleado no está activo o la salida es antes del ingreso.', 'salida');
  await registrarLog(q.uid, 'baja', M, `Baja de «${r.nombre}» el ${d.salida}: ${d.motivo}`, p, { referencia: d.id });
  return { mensaje: 'Empleado dado de baja.' };
}

export async function reactivar(q: Quien, i: { id?: unknown }, p: Peticion) {
  exigirEditar(q);
  const id = idDe(i.id);
  const r = await uno<{ nombre: string }>(`UPDATE nomina.empleados SET estado = 'activo', salida = NULL, motivo_salida = NULL, actualizado_en = now()
    WHERE id = :id AND estado = 'baja' AND deleted_at IS NULL RETURNING nombres || ' ' || apellidos AS nombre`, { id });
  if (!r) throw new HttpError(404, 'Empleado no encontrado o ya activo.', 'no_encontrado');
  await registrarLog(q.uid, 'reactivar', M, `Reingreso de «${r.nombre}»`, p, { referencia: id });
  return { mensaje: 'Empleado activo de nuevo.' };
}

export async function eliminarEmpleado(q: Quien, i: { id?: unknown }, p: Peticion) {
  exigirEditar(q);
  const id = idDe(i.id);
  // hon-4c2 (BTN-002): solo se borra un registro hecho por error; con historia se usa «Registrar salida»
  const h = await uno<{ motivo: string }>(`SELECT motivo FROM (VALUES
      ('recibos de nómina', EXISTS (SELECT 1 FROM nomina.recibos WHERE empleado_id = :id)),
      ('marcas del ponche', EXISTS (SELECT 1 FROM nomina.marcas WHERE empleado_id = :id)),
      ('novedades', EXISTS (SELECT 1 FROM nomina.novedades WHERE empleado_id = :id AND deleted_at IS NULL)),
      ('préstamos', EXISTS (SELECT 1 FROM nomina.prestamos WHERE empleado_id = :id AND deleted_at IS NULL)),
      ('ausencias', EXISTS (SELECT 1 FROM nomina.ausencias WHERE empleado_id = :id AND deleted_at IS NULL)),
      ('una liquidación', EXISTS (SELECT 1 FROM nomina.liquidaciones WHERE empleado_id = :id AND deleted_at IS NULL))
    ) AS x(motivo, hay) WHERE hay LIMIT 1`, { id });
  if (h) throw new HttpError(409, `Este empleado ya tiene ${h.motivo}: no se elimina. Si dejó de trabajar, usa «Registrar salida».`, 'historia');
  const r = await uno<{ nombre: string }>(`UPDATE nomina.empleados SET deleted_at = now(), deleted_by = :uid
    WHERE id = :id AND deleted_at IS NULL RETURNING nombres || ' ' || apellidos AS nombre`, { id, uid: q.uid });
  if (!r) throw new HttpError(404, 'Ese empleado ya no existe: actualiza la lista.', 'no_encontrado');
  await registrarLog(q.uid, 'eliminar', M, `Empleado «${r.nombre}» eliminado`, p, { referencia: id });
  return { mensaje: 'Empleado eliminado.' };
}

/** Dependientes y formación: guardar o quitar una fila de la ficha. */
export async function guardarDependiente(q: Quien, i: unknown, p: Peticion) {
  exigirEditar(q);
  const d = validar(dependienteSchema, i);
  const r = { e: d.empleado_id, n: d.nombre, pa: d.parentesco, na: d.nacimiento, doc: d.documento || null, a: d.adicional_sfs, id: d.id ?? 0 };
  const ok = d.id
    ? await ej(`UPDATE nomina.dependientes SET nombre = :n, parentesco = :pa, nacimiento = :na, documento = :doc, adicional_sfs = :a
        WHERE id = :id AND empleado_id = :e AND deleted_at IS NULL`, r)
    : await ej(`INSERT INTO nomina.dependientes (empleado_id, nombre, parentesco, nacimiento, documento, adicional_sfs)
        SELECT :e, :n, :pa, :na, :doc, :a WHERE EXISTS (SELECT 1 FROM nomina.empleados WHERE id = :e AND deleted_at IS NULL)`, r);
  if (!ok) throw new HttpError(404, 'Ese empleado o dependiente ya no existe: actualiza la lista.', 'no_encontrado');
  await registrarLog(q.uid, 'dependiente', M, `Dependiente «${d.nombre}» guardado`, p, { referencia: d.empleado_id });
  return { mensaje: 'Dependiente guardado.' };
}

export async function guardarFormacion(q: Quien, i: unknown, p: Peticion) {
  exigirEditar(q);
  const d = validar(formacionSchema, i);
  if (d.fecha && d.vence && d.vence < d.fecha) throw new HttpError(400, 'El vencimiento no puede ser antes de la fecha.', 'vence');
  const r = { e: d.empleado_id, t: d.tipo, de: d.descripcion, ins: d.institucion || null, num: d.numero || null, f: d.fecha, v: d.vence, id: d.id ?? 0 };
  const ok = d.id
    ? await ej(`UPDATE nomina.formacion SET tipo = :t, descripcion = :de, institucion = :ins, numero = :num, fecha = :f, vence = :v
        WHERE id = :id AND empleado_id = :e AND deleted_at IS NULL`, r)
    : await ej(`INSERT INTO nomina.formacion (empleado_id, tipo, descripcion, institucion, numero, fecha, vence)
        SELECT :e, :t, :de, :ins, :num, :f, :v WHERE EXISTS (SELECT 1 FROM nomina.empleados WHERE id = :e AND deleted_at IS NULL)`, r);
  if (!ok) throw new HttpError(404, 'Ese empleado o registro ya no existe: actualiza la lista.', 'no_encontrado');
  await registrarLog(q.uid, 'formacion', M, `Formación «${d.descripcion}» guardada`, p, { referencia: d.empleado_id });
  return { mensaje: 'Guardado.' };
}

const TABLAS_FILA = { dependiente: 'nomina.dependientes', formacion: 'nomina.formacion' } as const;
export async function quitarFila(q: Quien, i: unknown, p: Peticion) {
  exigirEditar(q);
  const { id, tipo: t } = validar(quitarFilaSchema, i);
  const r = await uno<{ empleado_id: number }>(`UPDATE ${TABLAS_FILA[t]} SET deleted_at = now() WHERE id = :id AND deleted_at IS NULL
    AND empleado_id IN (SELECT id FROM nomina.empleados WHERE deleted_at IS NULL) RETURNING empleado_id::int`, { id });
  if (!r) throw new HttpError(404, 'Ese registro ya no existe: actualiza la lista.', 'no_encontrado');
  await registrarLog(q.uid, 'quitar', M, `${t === 'dependiente' ? 'Dependiente' : 'Formación'} ${id} quitado`, p, { referencia: r.empleado_id });
  return { mensaje: 'Quitado.' };
}
