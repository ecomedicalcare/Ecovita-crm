import { CLAVES_VITALES, revisarVitales, vitalEnRango, type GuardarNota, type OrigenNota, type RespGuardarNota, type VitalesValores } from '@ecovita/shared';
import { tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { sanear } from '../medicolegal/plantillas';
import { exigirFirma } from '../medicos/autorizados';
import { CONTROL, HOY, VERSION, err, exigir, log, plano, puede, s, type Quien } from './comun';
import { origenAbierto, origenNota } from './origen';
import { exigirNoAnulado } from '../clinico/anular';

/**
 * Escrituras del formulario (nota-evolucion-actions.php › guardar y finalizar) y la adenda (F2). Corrige del CRM: código
 * reservado con candado por origen, médico firmante activo obligatorio al firmar (F3: la pantalla avisa si le falta firma o sello), fecha y hora de la
 * firma (F4), y una nota firmada ya no se reabre: se corrige con adenda.
 */
const CREAR = 'puede_crear_evaluaciones';
const fdo = (f: string) => f.split('-').reverse().join('/');
const fecha = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(s(v)) && !Number.isNaN(Date.parse(s(v))) ? s(v) : null);
const hora = (v: unknown) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(s(v)) ? s(v) : null);

async function siguienteCodigo(c: Cliente, origen: OrigenNota, id: number, base: string) {
  await uno(`SELECT pg_advisory_xact_lock(hashtext('nota_evol:' || :k))`, { k: `${origen}:${id}` }, c);
  const r = await uno<{ n: number }>(`SELECT coalesce(max(nullif(substring(codigo FROM '-EV(\\d+)$'), '')::int), 0)::int AS n FROM clinico.notas_evolucion
    WHERE ${origen === 'evaluacion' ? 'evaluacion_id' : 'consulta_id'} = :id`, { id }, c);
  return `${base}-EV${(r?.n ?? 0) + 1}`;
}

export async function guardarNota(q: Quien, g: GuardarNota, p: Peticion): Promise<RespGuardarNota> {
  exigir(puede(q, CREAR), 'No tienes permiso para escribir notas de evolución.');
  const origen: OrigenNota = g.origen === 'consulta' ? 'consulta' : 'evaluacion';
  // Lo imposible se dice con su campo; nunca se borra en silencio
  const mal = revisarVitales(g.vitales ?? {});
  if (mal.length) throw err(`${mal[0]!.mensaje}${mal.length > 1 ? ` ${mal.length === 2 ? 'Hay 1 dato más' : `Hay ${mal.length - 1} datos más`} por revisar.` : ''}`);
  const dia = fecha(g.fecha), prox = fecha(g.proximo_control);
  if (!dia) throw err('La fecha de la nota no es válida.');
  if (dia > s((await uno<{ h: string }>(`SELECT ${HOY}::text AS h`))?.h)) throw err('La fecha de la nota no puede ser futura.');
  if (prox && prox < dia) throw err(`El próximo control (${fdo(prox)}) no puede ser antes de la nota (${fdo(dia)}).`);
  const v: Record<string, unknown> = {
    fecha: dia, hora: hora(g.hora), prox,
    evol: ['mejora', 'estable', 'empeora'].includes(s(g.evolucion)) ? g.evolucion : null,
    subj: sanear(s(g.subjetivo)), obj: sanear(s(g.objetivo)), ana: sanear(s(g.analisis)), plan: sanear(s(g.plan)), u: q.uid,
  };
  for (const k of CLAVES_VITALES) v[k] = vitalEnRango(k, g.vitales?.[k]);
  const mf = Number(g.medico_firma_id) || 0;
  if (mf && !(await uno('SELECT 1 FROM clinico.medicos WHERE id = :id AND deleted_at IS NULL AND coalesce(activo, true)', { id: mf }))) throw err('El médico elegido ya no está activo. Elige otro.');
  v.mf = mf || null;
  const sets = `fecha_nota = :fecha, hora_nota = :hora::time, proximo_control = :prox, estado_evolucion = :evol, subjetivo = :subj, objetivo = :obj, analisis = :ana, plan = :plan,
    medico_firma_id = :mf, ${CLAVES_VITALES.map((k) => `${k} = :${k}`).join(', ')}`;
  const id = Number(g.id) || 0;
  if (id) {
    // Con la fila tomada: un autoguardado que llega junto con la firma ya no cambia la nota firmada
    const n = await tx(async (c) => {
      const x = await uno<{ estado: string; codigo: string; version: string; de_control: boolean }>(`SELECT n.estado, n.codigo, n.de_control, ${VERSION} AS version FROM clinico.notas_evolucion n WHERE n.id = :id AND n.deleted_at IS NULL FOR UPDATE`, { id }, c);
      if (!x) throw err('La nota no existe o está en la papelera.', 404, 'no_encontrado');
      if (x.de_control) throw err(CONTROL, 409, 'de_control');
      if (x.estado !== 'borrador') throw err(x.estado === 'anulado' ? 'La nota está anulada.' : 'La nota ya está firmada: corrígela con una adenda.', 409, 'firmada');
      // Dos personas con el mismo borrador abierto: el segundo guardado no borra en silencio lo del primero
      if (g.version !== undefined && g.version !== x.version) throw err('Otra persona guardó esta nota mientras la editabas.', 409, 'cambio_ajeno');
      const r = await uno<{ version: string }>(`UPDATE clinico.notas_evolucion n SET ${sets}, actualizado_en = now() WHERE n.id = :id RETURNING ${VERSION} AS version`, { ...v, id }, c);
      return { codigo: x.codigo, version: s(r?.version) };
    });
    return { id, codigo: n.codigo, guardado: new Date().toISOString(), version: n.version, msg: 'Borrador guardado.' };
  }
  const o = await origenNota(origen, Number(g.origen_id) || 0);
  if (!origenAbierto(o)) throw err(origen === 'evaluacion' ? 'La evaluación debe estar finalizada para agregarle notas.' : 'La consulta debe estar cerrada para agregarle notas.', 409, 'origen');
  const r = await tx(async (c) => {
    const codigo = await siguienteCodigo(c, origen, o.id, o.codigo);
    return uno<{ id: number; codigo: string; version: string }>(`INSERT INTO clinico.notas_evolucion AS n (origen, evaluacion_id, consulta_id, paciente_id, medico_usuario_id, creado_por, codigo, estado, creado_en,
        fecha_nota, hora_nota, proximo_control, estado_evolucion, subjetivo, objetivo, analisis, plan, medico_firma_id, ${CLAVES_VITALES.join(', ')})
      VALUES (:origen, :eid, :cid, :pid, :u, :u, :codigo, 'borrador', now(), :fecha, :hora::time, :prox, :evol, :subj, :obj, :ana, :plan, :mf, ${CLAVES_VITALES.map((k) => `:${k}`).join(', ')})
      RETURNING n.id::int, n.codigo, ${VERSION} AS version`, { ...v, origen, eid: origen === 'evaluacion' ? o.id : null, cid: origen === 'consulta' ? o.id : null, pid: o.paciente.id, codigo }, c);
  });
  await log(q, 'crear_nota', `Nota ${r!.codigo} creada (${o.codigo})`, p, r!.id);
  return { id: r!.id, codigo: r!.codigo, guardado: new Date().toISOString(), version: r!.version, msg: `Borrador ${r!.codigo} creado.` };
}

/** Firmar (finalizar): Análisis y Plan con texto y médico firmante activo (F3). Guarda fecha y hora (F4). */
export async function firmarNota(q: Quien, id: number, p: Peticion) {
  exigir(puede(q, CREAR), 'No tienes permiso para firmar notas de evolución.');
  const n = await uno<Record<string, unknown>>(`SELECT n.estado, n.codigo, n.analisis, n.plan, ${CLAVES_VITALES.map((k) => `n.${k}`).join(', ')}, n.medico_firma_id::int AS mf, m.firma, (m.id IS NOT NULL AND coalesce(m.activo, true)) AS activo,
      (SELECT e.estado FROM clinico.evaluaciones e WHERE e.id = n.evaluacion_id) AS eval_estado
    FROM clinico.notas_evolucion n LEFT JOIN clinico.medicos m ON m.id = n.medico_firma_id AND m.deleted_at IS NULL WHERE n.id = :id AND n.deleted_at IS NULL`, { id });
  if (!n) throw err('La nota no existe o está en la papelera.', 404, 'no_encontrado');
  if (n.estado !== 'borrador') throw err('Esta nota ya no está en borrador.', 409, 'estado');
  if (!plano(n.analisis) || !plano(n.plan)) throw err('Completa al menos Análisis y Plan antes de firmar.');
  if (!n.mf || !n.activo) throw err('Elige el médico que firma la nota (debe estar activo).');
  await exigirFirma(q, n.mf);
  const mal = revisarVitales(n as VitalesValores, true);
  if (mal.length) throw err(mal[0]!.mensaje);
  if (n.eval_estado === 'anulado') throw err('La evaluación de esta nota está anulada: la nota no se puede firmar.', 409, 'origen');
  // fin-13 (D7): firmar la nota no se frena por el cobro, pero sí si la orden de su evaluación o consulta se anuló con su factura
  const o = await uno<{ o: number | null }>(`SELECT coalesce(e.orden_id, c.orden_id)::int AS o FROM clinico.notas_evolucion n LEFT JOIN clinico.evaluaciones e ON e.id = n.evaluacion_id
    LEFT JOIN clinico.hc_consultas c ON c.id = n.consulta_id WHERE n.id = :id`, { id });
  await exigirNoAnulado(o?.o ?? null, 'El servicio de esta nota');
  const f = await uno(`UPDATE clinico.notas_evolucion SET estado = 'finalizado', firmado_en = now(), firmado_por = :u WHERE id = :id AND estado = 'borrador' AND deleted_at IS NULL RETURNING id`, { id, u: q.uid });
  if (!f) throw err('Esta nota ya no está en borrador.', 409, 'estado');
  await log(q, 'firmar_nota', `Nota ${s(n.codigo)} firmada a nombre del médico ID ${n.mf}`, p, id);
  return { ok: true, msg: `Nota ${s(n.codigo)} firmada.` };
}

/** Adenda (F2): corrige o completa una nota firmada sin cambiarla; queda con fecha, hora, autor y motivo. */
export async function adendaNota(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(puede(q, CREAR), 'No tienes permiso para agregar adendas.');
  const id = Number(i.id) || 0, texto = s(i.texto).trim().slice(0, 4000), motivo = s(i.motivo).trim().slice(0, 300);
  if (!texto || !motivo) throw err('Escribe la adenda y el motivo.');
  const n = await uno<{ estado: string; codigo: string }>('SELECT estado, codigo FROM clinico.notas_evolucion WHERE id = :id AND deleted_at IS NULL', { id });
  if (!n) throw err('La nota no existe o está en la papelera.', 404, 'no_encontrado');
  if (n.estado !== 'finalizado') throw err(n.estado === 'borrador' ? 'Un borrador se edita directamente; la adenda es para notas firmadas.' : 'La nota está anulada.', 409, 'estado');
  await uno('INSERT INTO clinico.notas_evolucion_adendas (nota_id, texto, motivo, autor_id) VALUES (:id, :t, :m, :u) RETURNING id', { id, t: texto, m: motivo, u: q.uid });
  await log(q, 'adenda_nota', `Adenda en la nota ${n.codigo}: ${motivo}`, p, id);
  return { ok: true, msg: 'Adenda agregada a la nota.' };
}
