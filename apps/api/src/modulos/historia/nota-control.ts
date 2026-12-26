import { SISTEMAS, type DxHc } from '@ecovita/shared';
import { ej, sel, uno, type Cliente } from '@/lib/pg';

/**
 * fcu-4 (N1): la consulta tipo «Control» ES la nota de evolución. Al finalizarse, su SOAP sale en Notas de evolución
 * (lista, PDF, ZIP, CSV y episodio) sin escribirlo dos veces: S = motivo y enfermedad actual; O = examen y signos;
 * A = diagnósticos y evolución; P = plan, medicamentos e indicaciones. La nota queda marcada `de_control` y se corrige en
 * la consulta (reabrirla la deja en borrador; finalizarla de nuevo la reescribe). Una por consulta.
 */
type Fila = Record<string, unknown>;
const t = (v: unknown) => (v == null ? '' : String(v).trim());
const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Un párrafo por línea, con su rótulo en negrita en el primero. */
const parrafo = (rotulo: string, texto: string) =>
  !texto ? '' : texto.split(/\r?\n/).filter((l) => l.trim()).map((l, i) => `<p>${i === 0 && rotulo ? `<strong>${esc(rotulo)}:</strong> ` : ''}${esc(l.trim())}</p>`).join('');
const json = <T>(v: unknown): T[] => { try { const x = typeof v === 'string' ? JSON.parse(v) : v; return Array.isArray(x) ? (x as T[]) : []; } catch { return []; } };
const obj = (v: unknown): Record<string, string> => { try { const x = typeof v === 'string' ? JSON.parse(v) : v; return x && typeof x === 'object' ? (x as Record<string, string>) : {}; } catch { return {}; } };
const EVOL = ['mejora', 'estable', 'empeora'];
/** Signos de la consulta → columnas de la nota. */
const VITAL: [string, string][] = [['ta_sistolica', 'presion_sistolica'], ['ta_diastolica', 'presion_diastolica'], ['fc', 'frecuencia_cardiaca'], ['fr', 'frecuencia_resp'],
  ['temperatura', 'temperatura'], ['spo2', 'saturacion_o2'], ['peso', 'peso'], ['glucemia', 'glucosa']];

/** SOAP de la consulta, como HTML saneado igual que el editor de Notas. Se exporta para probarlo. */
export function soapDeConsulta(c: Fila, meds: Fila[]) {
  const sis = obj(c.examen_sistemas);
  const examen = Object.entries(SISTEMAS).map(([k, [nombre]]) => (t(sis[k]) ? parrafo(nombre, t(sis[k])) : '')).join('');
  const dx = [t(c.diagnostico_nombre) && `${t(c.diagnostico_cie10) ? `${t(c.diagnostico_cie10)} · ` : ''}${t(c.diagnostico_nombre)}${t(c.tipo_diagnostico) === 'definitivo' ? ' (definitivo)' : ' (presuntivo)'}`,
    ...json<DxHc>(c.diagnosticos_otros).map((d) => `${t(d.cie10) ? `${t(d.cie10)} · ` : ''}${t(d.nombre)}`)].filter(Boolean);
  const receta = meds.map((m) => [t(m.medicamento), t(m.dosis), t(m.via), t(m.frecuencia), t(m.duracion)].filter(Boolean).join(' · ')).filter(Boolean);
  return {
    subjetivo: parrafo('Motivo', t(c.motivo_consulta)) + parrafo('Evolución', t(c.enfermedad_actual)) + parrafo('Tiempo de evolución', t(c.tiempo_evolucion))
      + parrafo('Revisión por sistemas', t(c.revision_sistemas)),
    objetivo: parrafo('Examen físico', t(c.examen_fisico)) + examen,
    analisis: dx.length ? `<ul>${dx.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>` : '',
    plan: parrafo('', t(c.plan_tratamiento)) + (receta.length ? `<p><strong>Medicamentos:</strong></p><ul>${receta.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>` : '')
      + parrafo('Indicaciones', t(c.indicaciones)),
  };
}

/** Escribe (o reescribe) la nota del control al finalizar la consulta; si la consulta dejó de ser un control, la quita. */
export async function notaDeControl(cx: Cliente, cid: number, uid: number) {
  const c = await uno<Fila>(`SELECT c.*, h.paciente_id::int AS pid, to_char(c.fecha_consulta, 'YYYY-MM-DD') AS f, to_char(c.fecha_consulta, 'HH24:MI') AS h
    FROM clinico.hc_consultas c JOIN clinico.historias_clinicas h ON h.id = c.historia_clinica_id WHERE c.id = :cid`, { cid }, cx);
  if (!c) return;
  const ya = await uno<{ id: number }>(`SELECT id::int FROM clinico.notas_evolucion WHERE consulta_id = :cid AND de_control AND deleted_at IS NULL`, { cid }, cx);
  if (t(c.tipo_consulta) !== 'control') {
    if (ya) await ej(`UPDATE clinico.notas_evolucion SET deleted_at = now(), deleted_by = :uid, motivo_borrado = 'La consulta ya no es un control' WHERE id = :id`, { id: ya.id, uid }, cx);
    return;
  }
  const [sv, meds] = await Promise.all([
    uno<Fila>(`SELECT * FROM clinico.hc_signos_vitales WHERE consulta_id = :cid AND deleted_at IS NULL ORDER BY id DESC LIMIT 1`, { cid }, cx),
    sel<Fila>(`SELECT medicamento, dosis, via, frecuencia, duracion FROM clinico.hc_tratamientos WHERE consulta_id = :cid AND deleted_at IS NULL ORDER BY id`, { cid }, cx),
  ]);
  const v: Record<string, unknown> = {
    ...soapDeConsulta(c, meds), fecha: c.f, hora: c.h, prox: c.proximo_control ?? null, mf: c.medico_id ?? null, u: uid, pid: c.pid,
    evol: EVOL.includes(t(c.estado_evolucion)) ? t(c.estado_evolucion) : null,
    ...Object.fromEntries(VITAL.map(([n, s]) => [n, sv?.[s] ?? null])),
  };
  const sets = `subjetivo = :subjetivo, objetivo = :objetivo, analisis = :analisis, plan = :plan, fecha_nota = :fecha::date, hora_nota = :hora::time, proximo_control = :prox,
    medico_firma_id = :mf, estado_evolucion = :evol, ${VITAL.map(([n]) => `${n} = :${n}`).join(', ')}`;
  if (ya) {
    await ej(`UPDATE clinico.notas_evolucion SET ${sets}, estado = 'finalizado', firmado_en = now(), actualizado_en = now() WHERE id = :id`, { ...v, id: ya.id }, cx);
    return;
  }
  await uno(`SELECT pg_advisory_xact_lock(hashtext('nota_evol:' || :k))`, { k: `consulta:${cid}` }, cx);
  const n = await uno<{ n: number }>(`SELECT coalesce(max(nullif(substring(codigo FROM '-EV(\\d+)$'), '')::int), 0)::int AS n FROM clinico.notas_evolucion WHERE consulta_id = :cid`, { cid }, cx);
  await ej(`INSERT INTO clinico.notas_evolucion (origen, consulta_id, paciente_id, medico_usuario_id, creado_por, codigo, estado, de_control, creado_en, actualizado_en, firmado_en,
      subjetivo, objetivo, analisis, plan, fecha_nota, hora_nota, proximo_control, medico_firma_id, estado_evolucion, ${VITAL.map(([n]) => n).join(', ')})
    VALUES ('consulta', :cid, :pid, :u, :u, :codigo, 'finalizado', true, now(), now(), now(), :subjetivo, :objetivo, :analisis, :plan, :fecha::date, :hora::time, :prox, :mf, :evol,
      ${VITAL.map(([n]) => `:${n}`).join(', ')})`, { ...v, cid, codigo: `CONS-${cid}-EV${(n?.n ?? 0) + 1}` }, cx);
}

/** Al reabrir la consulta, su nota vuelve a borrador hasta que se finalice otra vez. */
export const notaControlABorrador = (cx: Cliente, cid: number) =>
  ej(`UPDATE clinico.notas_evolucion SET estado = 'borrador', firmado_en = NULL, actualizado_en = now() WHERE consulta_id = :cid AND de_control AND deleted_at IS NULL`, { cid }, cx);
