import { NOMBRE_ROL, acuerdoHonorarioSchema, reglaHonorarioSchema, textoRegla } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { duplicado, idDe, validar, type Quien } from '../nomina/comun';
import { registrarLog } from '../perfil/registro';
import { COLUMNAS_ACUERDO, M, exigirFecha, exigirGestionar, hoyRD } from './comun';

/**
 * Escrituras de Honorarios › Acuerdos (hon-1a). H6: cambiar crea una versión desde una fecha. Si la fecha es la misma de
 * la versión vigente, se corrige esa; si es posterior, la vigente se cierra el día antes y empieza otra. H12: todo va a la
 * bitácora con el antes y el después.
 */
type Fila = Record<string, unknown> & { id: number; desde: string };
const COLS_REGLA = `id::int, medico_id::int, alcance, especialidad_id::int, categoria_id::int, item_id::int, rol, modelo, porcentaje::float8 AS porcentaje,
  fijo::float8 AS fijo, descontar_insumos, to_char(desde, 'YYYY-MM-DD') AS desde`;

async function nombreMedico(id: number | null, c?: unknown): Promise<string> {
  if (!id) return 'la tabla de la clínica';
  const m = await uno<{ n: string }>(`SELECT trim(nombre || ' ' || coalesce(apellido, '')) AS n FROM clinico.medicos WHERE id = :id AND deleted_at IS NULL`, { id }, c as never);
  if (!m) throw new HttpError(404, 'El médico ya no existe.', 'medico_id');
  return m.n;
}

export async function guardarRegla(q: Quien, i: unknown, p: Peticion) {
  exigirGestionar(q);
  const r = validar(reglaHonorarioSchema, i);
  const v = { ...r, u: q.uid };
  const res = await tx(async (c) => {
    const quien = await nombreMedico(r.medico_id, c);
    let antes: Fila | undefined;
    if (r.id) {
      antes = await uno<Fila>(`SELECT ${COLS_REGLA} FROM nomina.honorario_reglas WHERE id = :id AND deleted_at IS NULL AND hasta IS NULL`, { id: r.id }, c);
      if (!antes) throw new HttpError(404, 'Esa regla ya cambió o se quitó: recarga la lista.', 'id');
      if (antes.medico_id !== r.medico_id) throw new HttpError(400, 'La regla es de otro médico.', 'medico_id');
      exigirFecha(r.desde, antes.desde);
    }
    try {
      if (antes && antes.desde === r.desde) {
        await ej(`UPDATE nomina.honorario_reglas SET alcance = :alcance, especialidad_id = :especialidad_id, categoria_id = :categoria_id, item_id = :item_id,
          rol = :rol, modelo = :modelo, porcentaje = :porcentaje, fijo = :fijo, descontar_insumos = :descontar_insumos WHERE id = :id`, v, c);
      } else {
        if (antes) await ej(`UPDATE nomina.honorario_reglas SET hasta = :d::date - 1 WHERE id = :id`, { id: antes.id, d: r.desde }, c);
        await ej(`INSERT INTO nomina.honorario_reglas (medico_id, alcance, especialidad_id, categoria_id, item_id, rol, modelo, porcentaje, fijo,
          descontar_insumos, desde, creado_por) VALUES (:medico_id, :alcance, :especialidad_id, :categoria_id, :item_id, :rol, :modelo, :porcentaje, :fijo,
          :descontar_insumos, :desde::date, :u)`, v, c);
      }
    } catch (e) { duplicado(e, 'Ya hay una regla vigente para eso y ese rol: edítala en la lista.', 'alcance'); }
    return { quien, antes };
  });
  const que = `${NOMBRE_ROL[r.rol]} · ${textoRegla(r)} desde el ${r.desde}`;
  await registrarLog(q.uid, r.id ? 'editar_regla_honorario' : 'crear_regla_honorario', M, `Regla de ${res.quien}: ${que}`, p,
    { referencia: r.medico_id ?? 0, nuevos: { antes: res.antes ?? null, despues: r } });
  return { mensaje: res.antes && res.antes.desde !== r.desde ? `Regla cambiada desde el ${r.desde}; la anterior queda en el historial.` : 'Regla guardada.' };
}

/** Quitar una regla desde una fecha: si empieza ese día o después, se borra; si no, termina el día antes (H6). */
export async function quitarRegla(q: Quien, i: unknown, p: Peticion) {
  exigirGestionar(q);
  const o = (i ?? {}) as { id?: unknown; desde?: unknown };
  const id = idDe(o.id);
  const desde = typeof o.desde === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.desde) ? o.desde : hoyRD();
  const antes = await uno<Fila>(`SELECT ${COLS_REGLA} FROM nomina.honorario_reglas WHERE id = :id AND deleted_at IS NULL AND hasta IS NULL`, { id });
  if (!antes) throw new HttpError(404, 'Esa regla ya se quitó.', 'id');
  if (antes.desde >= desde) await ej(`UPDATE nomina.honorario_reglas SET deleted_at = now(), deleted_by = :u WHERE id = :id`, { id, u: q.uid });
  else await ej(`UPDATE nomina.honorario_reglas SET hasta = :d::date - 1 WHERE id = :id`, { id, d: desde });
  const quien = await nombreMedico(antes.medico_id as number | null);
  await registrarLog(q.uid, 'quitar_regla_honorario', M, `Regla quitada de ${quien} desde el ${desde}`, p, { referencia: (antes.medico_id as number) ?? 0, nuevos: { antes } });
  return { mensaje: 'Regla quitada.' };
}

/** H7–H9 y H3 (escalonado y mínimo): el acuerdo de un médico, con su versión. */
export async function guardarAcuerdo(q: Quien, i: unknown, p: Peticion) {
  exigirGestionar(q);
  const a = validar(acuerdoHonorarioSchema, i);
  const res = await tx(async (c) => {
    const quien = await nombreMedico(a.medico_id, c);
    if (a.ars_directas.length) {
      const n = await uno<{ n: number }>(`SELECT count(*)::int AS n FROM finanzas.ars WHERE id = ANY(:ids::bigint[]) AND deleted_at IS NULL`, { ids: a.ars_directas }, c);
      if (n?.n !== new Set(a.ars_directas).size) throw new HttpError(400, 'Una de las ARS ya no existe.', 'ars_directas');
    }
    const antes = await uno<Fila>(`SELECT ${COLUMNAS_ACUERDO} FROM nomina.honorario_acuerdos a WHERE a.medico_id = :m AND a.deleted_at IS NULL AND a.hasta IS NULL`, { m: a.medico_id }, c);
    exigirFecha(a.desde, antes?.desde ?? null);
    const v = { ...a, tramos: JSON.stringify([...a.tramos].sort((x, y) => x.desde - y.desde)), ars: [...new Set(a.ars_directas)], u: q.uid };
    if (antes && antes.desde === a.desde) {
      await ej(`UPDATE nomina.honorario_acuerdos SET cobra = :cobra, persona = :persona, rnc = :rnc, emite_comprobante = :emite_comprobante,
        tramos = :tramos::jsonb, minimo_mes = :minimo_mes, ars_directas = :ars::bigint[], notas = :notas WHERE id = :id`, { ...v, id: antes.id }, c);
    } else {
      if (antes) await ej(`UPDATE nomina.honorario_acuerdos SET hasta = :d::date - 1 WHERE id = :id`, { id: antes.id, d: a.desde }, c);
      await ej(`INSERT INTO nomina.honorario_acuerdos (medico_id, cobra, persona, rnc, emite_comprobante, tramos, minimo_mes, ars_directas, notas, desde, creado_por)
        VALUES (:medico_id, :cobra, :persona, :rnc, :emite_comprobante, :tramos::jsonb, :minimo_mes, :ars::bigint[], :notas, :desde::date, :u)`, v, c);
    }
    return { quien, antes };
  });
  await registrarLog(q.uid, 'acuerdo_honorario', M, `Acuerdo de ${res.quien} desde el ${a.desde}${a.cobra ? '' : ' (no cobra honorarios)'}`, p,
    { referencia: a.medico_id, nuevos: { antes: res.antes ?? null, despues: a } });
  return { mensaje: res.antes && res.antes.desde !== a.desde ? `Acuerdo cambiado desde el ${a.desde}; el anterior queda en el historial.` : 'Acuerdo guardado.' };
}
