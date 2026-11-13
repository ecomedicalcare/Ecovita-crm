import { QueryTypes, type Transaction } from 'sequelize';
import type { RespuestaPacientes } from '@ecovita/shared';
import { fechaBd, sequelize } from '@/lib/db';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { hayColumna, hayTabla } from './filtros';

/**
 * desactivar_paciente y mover_papelera(_multiple) de pacientes-actions.php. Mover a la papelera = pmMoverAPapelera: copia
 * la fila completa del paciente y su historia clínica (antecedentes, alergias, vacunas, tratamientos, familiares y
 * consultas con signos vitales) en papelera_pacientes y la quita de las tablas vivas, TODO en una transacción: si algo
 * falla no queda nada a medias y el paciente sigue activo.
 */
const sel = <T extends object>(sql: string, r: Record<string, unknown>, t?: Transaction) =>
  sequelize().query<T>(sql, { type: QueryTypes.SELECT, replacements: r, transaction: t });
const q = (sql: string, r: Record<string, unknown>, t?: Transaction) => sequelize().query(sql, { replacements: r, transaction: t });
/** Las fechas leídas se vuelven a escribir como texto en la misma zona (no se corren de hora). */
const txt = (v: unknown) => (v instanceof Date ? fechaBd(v) : (v ?? null));
const limpio = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, txt(v)]));

export async function desactivar(yo: number, id: number, p: Peticion): Promise<RespuestaPacientes> {
  const [, meta] = (await q(`UPDATE pacientes SET activo = 0${(await hayColumna('pacientes', 'updated_by')) ? ', updated_by = :yo' : ''} WHERE id = :id AND activo = 1`, { yo, id })) as [unknown, { affectedRows?: number }];
  if (!meta?.affectedRows) return { success: false, error: 'Paciente no encontrado o ya inactivo.' };
  await registrarLog(yo, 'desactivar', 'pacientes', `Paciente id=${id} desactivado`, p, { referencia: id });
  return { success: true, mensaje: 'Paciente desactivado correctamente.' };
}

async function moverUno(yo: number, pid: number, motivo: string, p: Peticion): Promise<{ ok: boolean; msg: string }> {
  const [pac] = await sel<Record<string, unknown>>('SELECT * FROM pacientes WHERE id = :pid AND activo = 1', { pid });
  if (!pac) return { ok: false, msg: 'Paciente no encontrado o ya inactivo.' };
  const nombre = `${pac.nombre ?? ''} ${pac.apellido ?? ''}`.trim();
  const snap: Record<string, unknown> = { paciente: limpio(pac), version: 2 };
  const [hc] = (await hayTabla('historia_clinica')) ? await sel<Record<string, unknown>>('SELECT * FROM historia_clinica WHERE paciente_id = :pid LIMIT 1', { pid }) : [];
  const hcId = hc ? Number(hc.id) : null;
  const hijas: [string, string, boolean][] = [['antecedentes', 'hc_antecedentes_personales', true], ['alergias', 'hc_alergias', false], ['vacunas', 'hc_vacunas', false],
    ['tratamientos', 'hc_tratamientos', false], ['familiares', 'hc_antecedentes_familiares', false]];
  let consultas: number[] = [];
  if (hc) {
    snap.historia_clinica = limpio(hc);
    for (const [k, t, unica] of hijas) {
      const filas = (await hayTabla(t)) ? (await sel<Record<string, unknown>>(`SELECT * FROM ${t} WHERE historia_clinica_id = :h`, { h: hcId })).map(limpio) : [];
      snap[k] = unica ? (filas[0] ?? null) : filas;
    }
    const cs = (await hayTabla('hc_consultas')) ? await sel<Record<string, unknown>>('SELECT * FROM hc_consultas WHERE historia_clinica_id = :h', { h: hcId }) : [];
    for (const c of cs) {
      const [sv] = (await hayTabla('hc_signos_vitales')) ? await sel<Record<string, unknown>>('SELECT * FROM hc_signos_vitales WHERE consulta_id = :c', { c: c.id }) : [];
      c.signos_vitales = sv ? limpio(sv) : null;
    }
    snap.consultas = cs.map(limpio);
    consultas = cs.map((c) => Number(c.id));
  }
  const g = (o: Record<string, unknown> | undefined, k: string) => (o ? txt(o[k]) : null);
  try {
    await sequelize().transaction(async (t) => {
      await q(
        `INSERT INTO papelera_pacientes (paciente_id_original, codigo, nombre, apellido, cedula, pasaporte, fecha_nacimiento, sexo, telefono, telefono2, email, direccion,
           foto, notas, created_at_original, hc_id_original, hc_numero_expediente, hc_tipo_sangre, hc_seguro_medico, hc_numero_poliza, hc_observaciones,
           hc_estado_civil, hc_ocupacion, hc_json, eliminado_por, motivo_eliminacion)
         VALUES (:pid, :codigo, :nombre, :apellido, :cedula, :pasaporte, :fn, :sexo, :tel, :tel2, :email, :dir, :foto, :notas, :creado, :hcId, :exp, :sangre,
           :seguro, :poliza, :obs, :civil, :ocup, :json, :yo, :motivo)`,
        {
          pid, codigo: g(pac, 'codigo'), nombre: g(pac, 'nombre'), apellido: g(pac, 'apellido'), cedula: g(pac, 'cedula'), pasaporte: g(pac, 'pasaporte'),
          fn: g(pac, 'fecha_nacimiento'), sexo: g(pac, 'sexo'), tel: g(pac, 'telefono'), tel2: g(pac, 'telefono2'), email: g(pac, 'email'), dir: g(pac, 'direccion'),
          foto: g(pac, 'foto'), notas: g(pac, 'notas'), creado: g(pac, 'created_at'), hcId, exp: g(hc, 'numero_expediente'), sangre: g(hc, 'tipo_sangre'),
          seguro: g(hc, 'seguro_medico'), poliza: g(hc, 'numero_poliza'), obs: g(hc, 'observaciones'), civil: g(hc, 'estado_civil'), ocup: g(hc, 'ocupacion'),
          json: JSON.stringify(snap), yo, motivo: motivo.slice(0, 255),
        },
        t,
      );
      if (hcId) {
        if (consultas.length && (await hayTabla('hc_signos_vitales'))) await q('DELETE FROM hc_signos_vitales WHERE consulta_id IN (:ids)', { ids: consultas }, t);
        for (const tb of ['hc_consultas', 'hc_alergias', 'hc_vacunas', 'hc_tratamientos', 'hc_antecedentes_personales', 'hc_antecedentes_familiares']) {
          if (await hayTabla(tb)) await q(`DELETE FROM ${tb} WHERE historia_clinica_id = :h`, { h: hcId }, t);
        }
        await q('DELETE FROM historia_clinica WHERE id = :h', { h: hcId }, t);
      }
      const [, meta] = (await q('DELETE FROM pacientes WHERE id = :pid', { pid }, t)) as [unknown, { affectedRows?: number }];
      if (!meta?.affectedRows) throw new Error('El paciente no pudo eliminarse de la tabla principal.');
    });
  } catch (e) {
    console.error('[pacientes] papelera', (e as Error).message);
    return { ok: false, msg: 'No se pudo mover a la papelera; la operación se revirtió y el paciente sigue activo.' };
  }
  await registrarLog(yo, 'papelera', 'pacientes', `Movido a papelera: ${nombre} (${String(pac.codigo ?? '')})${motivo ? ` — ${motivo}` : ''}`, p, { referencia: pid });
  return { ok: true, msg: `${nombre} se movió a la papelera.` };
}

export async function moverPapelera(yo: number, ids: number[], motivo: string, p: Peticion): Promise<RespuestaPacientes> {
  if (!(await hayTabla('papelera_pacientes'))) return { success: false, error: 'La papelera de pacientes no está disponible en esta base.' };
  let movidos = 0;
  let errores = 0;
  let ultimo = '';
  for (const id of [...new Set(ids)].slice(0, 200)) {
    const r = await moverUno(yo, id, motivo, p);
    if (r.ok) movidos++;
    else errores++;
    ultimo = r.msg;
  }
  if (!movidos) return { success: false, error: ultimo || 'No se pudo mover a la papelera.' };
  return { success: true, movidos, mensaje: ids.length === 1 ? ultimo : `${movidos} paciente(s) movido(s) a la papelera.${errores ? ` ${errores} con error.` : ''}` };
}
