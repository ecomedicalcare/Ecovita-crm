import { CLAVES_SIGNOS, SISTEMAS, TIPOS_CONSULTA, type DxHc, type MedConsulta } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { cfgBool } from '../acceso/config';
import { CIE10 } from './cie10';
import { VERSION_CONSULTA, esAdmin, esAutor, exigir, log, medicoPorId, nombreUsuario, puede, puedeConsultar, puedeEditarConsulta, type Quien } from './comun';
import { hcOError, quitarNoAplica, tocar } from './escribir';
import { ahoraRd, bool, fecha, fechaHora, hoyRd, signosLimpiar, signosVacios, txt, viaNorm } from './util';
import { exigirFirma } from '../medicos/autorizados';
import { devolver, MOTIVO_CAMBIO, reemplazar } from './reemplazo';
import { notaControlABorrador, notaDeControl } from './nota-control';

/** Consulta: guardar borrador o cerrar (con signos y medicación), descartar borrador, reabrir (superadmin) y adendas. */
type In = Record<string, unknown>;
const V = 'deleted_at IS NULL';
const err = (msg: string, st = 400, codigo = 'validacion') => new HttpError(st, msg, codigo);

function medsDe(v: unknown): MedConsulta[] {
  const out: MedConsulta[] = [];
  for (const t of Array.isArray(v) ? (v as In[]) : []) {
    const n = txt(t?.medicamento, 150);
    if (!n) continue;
    out.push({ medicamento: n, medicamento_id: Number(t.medicamento_id) || null, principio_activo: txt(t.principio_activo, 120),
      dosis: txt(t.dosis, 60) ?? 'Según indicación', via: viaNorm(t.via ?? 'oral'), frecuencia: txt(t.frecuencia, 60) ?? 'Según indicación',
      duracion: txt(t.duracion, 60), indicaciones: txt(t.indicaciones, 1000) });
  }
  return out;
}

export async function consultaGuardar(q: Quien, i: In, p: Peticion) {
  exigir(puedeConsultar(q), 'No tienes permiso para registrar consultas.');
  const hc = await hcOError(i.hc_id);
  const hid = Number(hc.id);
  const cerrar = bool(i.cerrar);
  let id = Number(i.id) || 0;
  let actual: Record<string, unknown> | undefined;
  if (id) {
    actual = await uno(`SELECT id, estado, creado_por, medico_id, to_char(fecha_consulta, 'YYYY-MM-DD HH24:MI:SS') AS fecha_consulta
                          FROM clinico.hc_consultas WHERE id = :id AND historia_clinica_id = :hid AND ${V}`, { id, hid });
    if (!actual) throw err('La consulta ya no existe.', 404, 'no_encontrado');
    if (!puedeEditarConsulta(actual, q))
      throw err(actual.estado === 'cerrada' ? 'Esta consulta ya está cerrada: agrégale una adenda.' : 'Solo el médico que la inició puede editar este borrador.', 403, 'sin_permiso');
  }
  const motivo = txt(i.motivo_consulta, 5000);
  let dxNom = txt(i.diagnostico_nombre, 200);
  const dxCod = txt(String(i.diagnostico_cie10 ?? '').toUpperCase(), 10);
  const sig = (i.signos && typeof i.signos === 'object' ? i.signos : {}) as In;
  if (cerrar) {
    const falta: string[] = [];
    if (!motivo) falta.push('motivo de consulta');
    if (!dxNom && !dxCod && (await cfgBool('hc_cerrar_requiere_diagnostico', true))) falta.push('diagnóstico');
    if (falta.length) throw err(`Para cerrar la consulta falta: ${falta.join(' y ')}.`, 422, 'falta');
    if (!dxNom && dxCod) dxNom = CIE10[dxCod] ?? dxCod;
  } else if (!id && !motivo && !dxNom && !txt(i.enfermedad_actual) && signosVacios(sig)) throw err('El borrador está vacío.');

  // Médico que firma: el conectado; el superadmin (o quien no es médico) puede elegir otro
  let medFirma = q.med?.id ?? null;
  if ((esAdmin(q) || !q.med) && Number(i.medico_id)) medFirma = Number(i.medico_id);
  let esp: string | null = null;
  if (medFirma) {
    const m = await medicoPorId(medFirma);
    if (!m) medFirma = null;
    else esp = txt(m.especialidad, 80);
  }
  if (cerrar && !medFirma) throw err('Elige el médico que firma la consulta.', 422, 'falta');
  if (cerrar) await exigirFirma(q, medFirma);

  const otros: DxHc[] = [];
  for (const d of Array.isArray(i.diagnosticos_otros) ? (i.diagnosticos_otros as unknown[]) : []) {
    const o = (d && typeof d === 'object' ? d : { nombre: d }) as In;
    const n = txt(o.nombre, 200);
    if (n) otros.push({ cie10: txt(String(o.cie10 ?? o.codigo ?? '').toUpperCase(), 10), nombre: n });
  }
  const ex: Record<string, string> = {};
  const exIn = (i.examen_sistemas && typeof i.examen_sistemas === 'object' ? i.examen_sistemas : {}) as In;
  for (const k of Object.keys(SISTEMAS)) {
    const t = txt(exIn[k], 2000);
    if (t) ex[k] = t;
  }
  const fechaC = fechaHora(i.fecha_consulta) ?? (actual?.fecha_consulta as string) ?? ahoraRd();
  if (new Date(`${fechaC.replace(' ', 'T')}-04:00`).getTime() > Date.now() + 3600_000) throw err('La fecha de la consulta no puede estar en el futuro.');
  let citaId: number | null = Number(i.cita_id) || null;
  if (citaId) {
    const ci = await uno<{ paciente_id: number | null }>(`SELECT paciente_id FROM agenda.citas WHERE id = :id AND ${V}`, { id: citaId });
    if (!ci || (ci.paciente_id && Number(ci.paciente_id) !== Number(hc.paciente_id))) citaId = null;
  }
  const prox = fecha(i.proximo_control);
  // Un borrador retomado días después trae su control ya vencido: se sigue guardando y se exige al cerrar
  if (prox && prox < hoyRd() && (cerrar || !id)) throw err('El próximo control debe ser hoy o una fecha futura.');
  const meds = medsDe(i.tratamientos);
  const avisos: string[] = [];
  const sv = signosLimpiar(sig, avisos);
  // fcu-4: «Seguimiento» y «Control» son lo mismo; lo nuevo se guarda como control (las viejas conservan su tipo)
  const tipo = i.tipo_consulta === 'seguimiento' ? 'control' : TIPOS_CONSULTA[String(i.tipo_consulta)] ? String(i.tipo_consulta) : 'consulta';

  const v: Record<string, unknown> = {
    tipo_consulta: tipo, cita_id: citaId, motivo_consulta: motivo ?? '', enfermedad_actual: txt(i.enfermedad_actual, 10000), tiempo_evolucion: txt(i.tiempo_evolucion, 60),
    revision_sistemas: txt(i.revision_sistemas, 5000), examen_fisico: txt(i.examen_fisico, 10000), examen_sistemas: Object.keys(ex).length ? JSON.stringify(ex) : null,
    diagnostico_cie10: dxCod, diagnostico_nombre: dxNom, diagnosticos_otros: otros.length ? JSON.stringify(otros) : null,
    tipo_diagnostico: i.tipo_diagnostico === 'definitivo' ? 'definitivo' : 'presuntivo', plan_tratamiento: txt(i.plan_tratamiento, 10000),
    indicaciones: txt(i.indicaciones, 10000), proximo_control: prox, medico_id: medFirma, especialidad: esp, fecha_consulta: fechaC,
    estado_evolucion: ['mejora', 'estable', 'empeora'].includes(String(i.estado_evolucion)) ? String(i.estado_evolucion) : null,
    notas_privadas: txt(i.notas_privadas, 5000), estado: cerrar ? 'cerrada' : 'borrador', tratamientos_borrador: !cerrar && meds.length ? JSON.stringify(meds) : null,
  };
  const cols = Object.keys(v);
  let version = '';
  id = await tx(async (c) => {
    let cid = id;
    if (cid) {
      // Con la fila tomada: un autoguardado que se cruza con el cierre no la devuelve a borrador, ni una pestaña vieja borra lo nuevo
      const hoyFila = await uno<{ estado: string; version: string }>(`SELECT estado, ${VERSION_CONSULTA} AS version FROM clinico.hc_consultas WHERE id = :cid AND ${V} FOR UPDATE`, { cid }, c);
      if (!hoyFila) throw err('La consulta ya no existe.', 404, 'no_encontrado');
      if (hoyFila.estado !== actual!.estado) throw err('Esta consulta ya está cerrada: agrégale una adenda.', 409, 'cerrada');
      if (i.version && String(i.version) !== hoyFila.version) throw err('Esta consulta se guardó desde otra pestaña u otro equipo.', 409, 'cambio_ajeno');
    }
    const cierre = cerrar ? ', cerrada_en = now(), cerrada_por = :uid' : '';
    if (cid) await ej(`UPDATE clinico.hc_consultas SET ${cols.map((k) => `${k} = :${k}`).join(', ')}, actualizado_en = now()${cierre} WHERE id = :cid`, { ...v, cid, uid: q.uid }, c);
    else cid = Number((await uno<{ id: number }>(
      `INSERT INTO clinico.hc_consultas (historia_clinica_id, creado_por, ${cols.join(', ')}${cerrar ? ', cerrada_en, cerrada_por' : ''})
       VALUES (:hid, :uid, ${cols.map((k) => `:${k}`).join(', ')}${cerrar ? ', now(), :uid' : ''}) RETURNING id`, { ...v, hid, uid: q.uid }, c))!.id);
    // Signos vitales: uno por consulta
    if (signosVacios(sv)) await ej(`UPDATE clinico.hc_signos_vitales SET deleted_at = now(), deleted_by = :uid, motivo_borrado = 'Signos vaciados' WHERE consulta_id = :cid AND ${V}`, { cid, uid: q.uid }, c);
    else {
      const k = [...CLAVES_SIGNOS, 'imc'];
      const r = Object.fromEntries(k.map((x) => [x, sv[x as keyof typeof sv]]));
      await ej(`INSERT INTO clinico.hc_signos_vitales (consulta_id, ${k.join(', ')}, tomados_en) VALUES (:cid, ${k.map((x) => `:${x}`).join(', ')}, :f::timestamp)
                ON CONFLICT (consulta_id) WHERE deleted_at IS NULL DO UPDATE SET ${k.map((x) => `${x} = EXCLUDED.${x}`).join(', ')}, tomados_en = EXCLUDED.tomados_en`,
        { ...r, cid, f: fechaC }, c);
    }
    // Al cerrar: los medicamentos pasan a la medicación del paciente (prescrito_por es el usuario; el médico está en la consulta)
    if (cerrar && meds.length) {
      for (const m of meds) {
        const luego = await reemplazar(c, { hid, cid, fecha: fechaC }, m);
        if (luego) avisos.push(`«${m.medicamento}» queda en el historial: una consulta posterior ya lo cambió.`);
        await ej(`INSERT INTO clinico.hc_tratamientos (historia_clinica_id, consulta_id, medicamento, medicamento_id, principio_activo, dosis, via, frecuencia, duracion,
                    fecha_inicio, activo, indicaciones, prescrito_por, fecha_fin, finalizado_en, motivo_fin, reemplazado_en_consulta) VALUES (:hid, :cid, :medicamento, :medicamento_id, :principio_activo, :dosis, :via,
                    :frecuencia, :duracion, :fi, :act, :indicaciones, :pp, :ffin, CASE WHEN :act THEN NULL ELSE now() END, :mot, :por)`,
          { ...m, hid, cid, fi: fechaC.slice(0, 10), pp: q.uid, act: !luego, ffin: luego?.desde ?? null, mot: luego ? MOTIVO_CAMBIO : null, por: luego?.consulta ?? null }, c);
      }
      await quitarNoAplica(hc, 'tratamientos', c);
    }
    if (cerrar) await notaDeControl(c, cid!, q.uid); // fcu-4: el control es la nota de evolución
    await tocar(hid, q.uid, c);
    version = (await uno<{ v: string }>(`SELECT ${VERSION_CONSULTA} AS v FROM clinico.hc_consultas WHERE id = :cid`, { cid }, c))?.v ?? '';
    return cid;
  });
  await log(q, cerrar ? 'consulta_cerrar' : 'consulta_borrador', `${cerrar ? 'Consulta cerrada' : 'Borrador guardado'} #${id} · ${hc.numero_expediente}${dxNom ? ` · Dx: ${dxNom}` : ''}`, p, hid);
  const cita = cerrar && citaId ? ((await uno<{ id: number; estado: string }>('SELECT id, estado FROM agenda.citas WHERE id = :id', { id: citaId })) ?? null) : null;
  return { ok: true as const, id, estado: cerrar ? 'cerrada' : 'borrador', imc: sv.imc, avisos, cita, version,
    msg: cerrar ? 'Consulta cerrada y agregada a la historia.' : 'Borrador guardado.' };
}

export async function consultaEliminar(q: Quien, i: In, p: Peticion) {
  const c = await uno<Record<string, unknown>>(`SELECT id, historia_clinica_id, estado, creado_por, medico_id FROM clinico.hc_consultas WHERE id = :id AND ${V}`, { id: Number(i.id) || 0 });
  if (!c) throw err('Consulta no encontrada.', 404, 'no_encontrado');
  if (c.estado !== 'borrador') throw err('Una consulta cerrada no se elimina: forma parte del expediente.', 403, 'sin_permiso');
  if (!esAdmin(q) && !esAutor(c, q)) throw err('Solo el autor puede descartar este borrador.', 403, 'sin_permiso');
  // con-4: lo que el paciente ya se llevó firmado no puede quedar sin su consulta
  if (await uno(`SELECT 1 FROM documentos.indicaciones WHERE consulta_id = :id AND ${V} AND estado <> 'anulada'
                 UNION ALL SELECT 1 FROM documentos.certificados WHERE consulta_id = :id AND ${V} AND estado <> 'anulado' LIMIT 1`, { id: c.id }))
    throw err('Esta consulta ya tiene documentos emitidos: anúlalos antes de descartarla.', 409, 'con_documentos');
  await ej(`UPDATE clinico.hc_consultas SET deleted_at = now(), deleted_by = :uid, motivo_borrado = 'Borrador descartado' WHERE id = :id`, { uid: q.uid, id: c.id });
  await log(q, 'consulta_descartar', `Borrador #${c.id} descartado`, p, Number(c.historia_clinica_id));
  return { ok: true as const, msg: 'Borrador descartado.' };
}

export async function consultaReabrir(q: Quien, i: In, p: Peticion) {
  exigir(esAdmin(q), 'Solo el superadministrador puede reabrir una consulta cerrada.');
  const c = await uno<Record<string, unknown>>(`SELECT id, historia_clinica_id, estado FROM clinico.hc_consultas WHERE id = :id AND ${V}`, { id: Number(i.id) || 0 });
  if (!c) throw err('Consulta no encontrada.', 404, 'no_encontrado');
  if (c.estado !== 'cerrada') throw err('La consulta ya es un borrador.');
  const motivo = txt(i.motivo, 500);
  if (!motivo) throw err('Indica por qué se reabre la consulta (queda en el expediente).');
  const autor = await nombreUsuario(q.uid);
  await tx(async (x) => {
    // los medicamentos que generó vuelven al borrador (y salen de la medicación del paciente)
    const tr = await sel(`SELECT medicamento, medicamento_id, principio_activo, dosis, via, frecuencia, duracion, indicaciones FROM clinico.hc_tratamientos
                           WHERE consulta_id = :id AND ${V} ORDER BY id`, { id: c.id }, x);
    await devolver(x, Number(c.id));
    await ej(`UPDATE clinico.hc_tratamientos SET deleted_at = now(), deleted_by = :uid, motivo_borrado = 'Consulta reabierta' WHERE consulta_id = :id AND ${V}`, { id: c.id, uid: q.uid }, x);
    await ej(`UPDATE clinico.hc_consultas SET estado = 'borrador', cerrada_en = NULL, cerrada_por = NULL, tratamientos_borrador = :tb, actualizado_en = now() WHERE id = :id`,
      { tb: tr.length ? JSON.stringify(tr) : null, id: c.id }, x);
    await notaControlABorrador(x, Number(c.id));
    await ej('INSERT INTO clinico.hc_adendas (consulta_id, texto, autor_id, autor_nombre) VALUES (:id, :t, :uid, :n)',
      { id: c.id, t: `Consulta reabierta para corrección. Motivo: ${motivo}`, uid: q.uid, n: autor }, x);
  });
  await log(q, 'consulta_reabrir', `Consulta #${c.id} reabierta · motivo: ${motivo}`, p, Number(c.historia_clinica_id));
  return { ok: true as const, msg: 'Consulta reabierta como borrador.' };
}

export async function adendaAgregar(q: Quien, i: In, p: Peticion) {
  exigir(puede(q, 'puede_editar_historia_clinica'));
  const c = await uno<{ id: number; historia_clinica_id: number }>(`SELECT id, historia_clinica_id FROM clinico.hc_consultas WHERE id = :id AND ${V}`, { id: Number(i.id) || 0 });
  if (!c) throw err('Consulta no encontrada.', 404, 'no_encontrado');
  const t = txt(i.texto, 5000);
  if (!t) throw err('Escribe el texto de la adenda.');
  const r = await uno<{ id: number }>('INSERT INTO clinico.hc_adendas (consulta_id, texto, autor_id, autor_nombre) VALUES (:id, :t, :uid, :n) RETURNING id',
    { id: c.id, t, uid: q.uid, n: await nombreUsuario(q.uid) });
  await log(q, 'adenda', `Adenda en consulta #${c.id}`, p, Number(c.historia_clinica_id));
  return { ok: true as const, id: Number(r!.id), msg: 'Adenda agregada.' };
}
