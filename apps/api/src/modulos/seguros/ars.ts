import type { Ars, SeguroPaciente } from '@ecovita/shared';
import { documentoFiscal } from '@ecovita/shared';
import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import { volverDeLaPapelera } from '@/lib/borrado';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { err, exigir, s, type Quien } from '../ventas/comun';

/**
 * Seguros (ARS) · fin-9a (docs/plan-seguros-ars.md): catálogo de ARS y seguros de cada paciente. Ver con «Ver facturas»;
 * crear, editar y desactivar con «Facturar» (los permisos del PHP). La ARS pública (SeNaSa…) factura su lote con NCF
 * gubernamental; la glosa la asume la clínica o el paciente según la ARS (Carlos, 27-nov).
 */
const COLS = `a.id::int AS id, a.nombre, coalesce(a.rnc, '') AS rnc, a.publica, coalesce(a.telefono, '') AS telefono, coalesce(a.correo, '') AS correo,
  a.glosa_asume, coalesce(a.notas, '') AS notas, a.activa, (SELECT coalesce(sum(r.monto), 0)::float FROM finanzas.ars_reclamos r WHERE r.ars_id = a.id
    AND r.estado IN ('por_reclamar', 'reclamado')) AS por_cobrar`;

export async function listarArs(q: Quien, todas = false): Promise<Ars[]> {
  exigir(q, 'puede_ver_facturas', 'No tienes permiso para ver las ARS.');
  return sel<Ars>(`SELECT ${COLS} FROM finanzas.ars a WHERE a.deleted_at IS NULL ${todas ? '' : 'AND a.activa'} ORDER BY a.activa DESC, a.nombre`);
}

export async function guardarArs(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_crear_facturas', 'No tienes permiso para editar las ARS.');
  const id = Number(i.id) || 0, nombre = s(i.nombre).trim().slice(0, 120), rnc0 = s(i.rnc).trim();
  if (nombre.length < 2) throw err('Escribe el nombre de la ARS.');
  const doc = rnc0 ? documentoFiscal(rnc0) : null;
  if (doc && !doc.ok) throw err('El RNC no es válido: revisa los dígitos.');
  const v = { nombre, rnc: doc?.formato || null, publica: i.publica === true, telefono: s(i.telefono).trim().slice(0, 40) || null, correo: s(i.correo).trim().slice(0, 150) || null,
    glosa: i.glosa_asume === 'paciente' ? 'paciente' : 'clinica', notas: s(i.notas).trim().slice(0, 500) || null, activa: i.activa !== false, u: q.uid, id };
  const r = await tx(async (t) => {
    if (await uno(`SELECT 1 AS x FROM finanzas.ars WHERE lower(nombre) = lower(:nombre) AND deleted_at IS NULL AND id <> :id`, v, t)) throw err('Ya hay una ARS con ese nombre.', 409, 'repetida');
    if (id) {
      const ok = await uno(`UPDATE finanzas.ars SET nombre = :nombre, rnc = :rnc, publica = :publica, telefono = :telefono, correo = :correo, glosa_asume = :glosa, notas = :notas,
          activa = :activa, actualizado_en = now() WHERE id = :id AND deleted_at IS NULL RETURNING id`, v, t);
      if (!ok) throw err('Esa ARS ya no existe.', 404, 'no_encontrado');
      return id;
    }
    return (await uno<{ id: number }>(`INSERT INTO finanzas.ars (nombre, rnc, publica, telefono, correo, glosa_asume, notas, activa, creado_por)
      VALUES (:nombre, :rnc, :publica, :telefono, :correo, :glosa, :notas, :activa, :u) RETURNING id::int AS id`, v, t))!.id;
  });
  await registrarLog(q.uid, id ? 'editar_ars' : 'crear_ars', 'finanzas', `${id ? 'Editó' : 'Creó'} la ARS ${nombre}`, p, { referencia: r });
  return { id: r, mensaje: id ? 'ARS guardada.' : `ARS ${nombre} creada.` };
}

/**
 * A la papelera (pap-5). Solo la que nadie usa (creada por error o repetida): con citas, pacientes, médicos o reclamos se desactiva,
 * para no dejar sin nombre lo que ya la menciona. Cuentan también las citas de la papelera, que pueden volver con su ARS.
 */
export async function eliminarArs(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_crear_facturas', 'No tienes permiso para eliminar las ARS.');
  const id = Number(i.id) || 0;
  const nombre = await tx(async (t) => {
    const a = await uno<{ nombre: string }>('SELECT nombre FROM finanzas.ars WHERE id = :id AND deleted_at IS NULL FOR UPDATE', { id }, t);
    if (!a) throw err('Esa ARS ya no existe.', 404, 'no_encontrado');
    const uso = await uno<Record<'citas' | 'pacientes' | 'medicos' | 'reclamos', boolean>>(`SELECT
        EXISTS (SELECT 1 FROM agenda.citas c WHERE c.ars_id = :id) AS citas,
        EXISTS (SELECT 1 FROM clinico.paciente_seguros s WHERE s.ars_id = :id AND s.deleted_at IS NULL) AS pacientes,
        EXISTS (SELECT 1 FROM clinico.medico_ars m WHERE m.ars_id = :id AND m.deleted_at IS NULL) AS medicos,
        EXISTS (SELECT 1 FROM finanzas.ars_reclamos r WHERE r.ars_id = :id) OR EXISTS (SELECT 1 FROM finanzas.ars_lotes l WHERE l.ars_id = :id) AS reclamos`, { id }, t);
    const con = [uso?.citas && 'citas', uso?.pacientes && 'pacientes', uso?.medicos && 'médicos', uso?.reclamos && 'reclamos'].filter(Boolean);
    if (con.length) throw err(`«${a.nombre}» tiene ${con.join(', ').replace(/, ([^,]+)$/, ' y $1')}: desactívala en lugar de eliminarla.`, 409, 'en_uso');
    await ej('UPDATE finanzas.ars SET deleted_at = now(), deleted_by = :u, motivo_borrado = :m WHERE id = :id', { id, u: q.uid, m: s(i.motivo).trim().slice(0, 300) || null }, t);
    return a.nombre;
  });
  await registrarLog(q.uid, 'eliminar_ars', 'finanzas', `ARS a la papelera: ${nombre}`, p, { referencia: id });
  return { ids: [id], mensaje: `«${nombre}» enviada a la papelera.` };
}

/** Seguros del paciente (el principal primero), para la cita y su ficha. */
export async function segurosDe(pacienteId: number, c?: Cliente): Promise<SeguroPaciente[]> {
  return sel<SeguroPaciente>(`SELECT s.id::int AS id, s.ars_id::int AS ars_id, a.nombre AS ars, coalesce(s.plan, '') AS plan, s.numero_afiliado AS afiliado, s.principal,
      s.vence::text AS vence FROM clinico.paciente_seguros s JOIN finanzas.ars a ON a.id = s.ars_id WHERE s.paciente_id = :p AND s.deleted_at IS NULL
    ORDER BY s.principal DESC, s.id`, { p: pacienteId }, c);
}

/** Al agendar con ARS y afiliado, el paciente queda con ese seguro (el primero que tenga es el principal). */
export async function recordarSeguro(c: Cliente, pacienteId: number, arsId: number, afiliado: string, uid: number, plan: string | null = null) {
  if (!pacienteId || !arsId || !afiliado) return;
  await ej(`INSERT INTO clinico.paciente_seguros (paciente_id, ars_id, numero_afiliado, plan, principal, creado_por)
      VALUES (:p, :a, :n, :pl, NOT EXISTS (SELECT 1 FROM clinico.paciente_seguros WHERE paciente_id = :p AND deleted_at IS NULL), :u)
    ON CONFLICT (paciente_id, ars_id) WHERE deleted_at IS NULL DO UPDATE SET numero_afiliado = EXCLUDED.numero_afiliado, plan = coalesce(EXCLUDED.plan, paciente_seguros.plan)`,
  { p: pacienteId, a: arsId, n: afiliado, pl: plan || null, u: uid }, c);
}

/** Restaurar desde la Papelera general (pap-2). Sin revisar permisos: los revisa quien llama. */
export async function devolverArs(uid: number, id: number, p: Peticion) {
  if (!(await volverDeLaPapelera('finanzas.ars', id))) return false;
  await registrarLog(uid, 'restaurar_ars', 'finanzas', `ARS #${id} de vuelta de la papelera`, p, { referencia: id });
  return true;
}
