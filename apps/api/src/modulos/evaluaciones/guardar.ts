import { exigirCobro, exigirPuertaConOrden, ordenDe } from '../clinico/barrera';
import { randomBytes } from 'node:crypto';
import { COLS_EXTRA_EVAL, aptitudDetVacia, faltaParaFirmar, limpiarExtraEval, revisarEval, type GuardarEval, type RespGuardarEval } from '@ecovita/shared';
import { cambiosPorSeccion, registrarHistorial } from './firma';
import { tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { cfgBool } from '../acceso/config';
import { exigirFirma } from '../medicos/autorizados';
import { VERSION, err, exigir, log, puede, s, type Quien } from './comun';
import { casillasDeListas } from './casillas';
import { valoresGuardar } from './valores';
import { disenoEnUso } from '../docmed/diseno';
import { prellenarHistoria } from './hc/prellenar';

/**
 * crear_evaluacion / editar_evaluacion. Vigencia como Certificados: los días se guardan
 * siempre y la fecha de vencimiento solo al finalizar (hoy + días); si ya estaba finalizada y los días no cambiaron se
 * conserva la fecha (corregir un dato no extiende la vigencia). Corrige del CRM: el código se toma con un candado
 * (dos médicos guardando a la vez ya no chocan) y cada guardado queda en la bitácora.
 */
type Fila = Record<string, unknown>;
const ident = (c: string) => { if (!/^[a-z0-9_]+$/.test(c)) throw err('Campo no válido.'); return c; };

export async function codigoNuevo(c: Cliente): Promise<string> {
  const anio = new Date().getFullYear();
  await (c as { query: (t: string, v: unknown[]) => Promise<unknown> }).query('SELECT pg_advisory_xact_lock(hashtext($1))', [`eval-codigo-${anio}`]);
  const r = await uno<{ n: number }>(`SELECT coalesce(max(nullif(regexp_replace(split_part(codigo, '-', 3), '\\D', '', 'g'), '')::int), 0)::int AS n
    FROM clinico.evaluaciones WHERE codigo LIKE :pre`, { pre: `EVAL-${anio}-%` }, c);
  return `EVAL-${anio}-${String((r?.n ?? 0) + 1).padStart(5, '0')}`;
}

/** «Guardar el contacto en la ficha de la empresa»: completa SOLO lo vacío (nunca reemplaza). */
async function completarEmpresa(c: Cliente, empresaId: number, v: Fila): Promise<number> {
  const mapa: [string, string][] = [['contacto_nombre', 'lab_contacto'], ['contacto_cargo', 'lab_contacto_cargo'], ['contacto_email', 'lab_correo'], ['telefono', 'lab_telefono']];
  let n = 0;
  for (const [col, campo] of mapa) {
    const val = s(v[campo]).trim();
    if (!val) continue;
    const extra = col === 'contacto_email' ? ` AND coalesce(email, '') <> :val` : ''; // el correo general no se copia como correo de RR. HH.
    const r = await uno<{ id: number }>(`UPDATE ocupacional.empresas SET ${col} = :val WHERE id = :id AND coalesce(${col}, '') = ''${extra} RETURNING id::int`, { val, id: empresaId }, c);
    if (r) n++;
  }
  return n;
}

export async function guardar(q: Quien, g: GuardarEval, p: Peticion): Promise<RespGuardarEval> {
  exigir(puede(q, 'puede_crear_evaluaciones'), 'No tienes permiso para crear o editar evaluaciones.');
  const id = Number(g.id) || 0, estado = g.estado === 'finalizado' ? 'finalizado' : 'borrador';
  const dias = Math.min(3650, Math.max(0, Math.trunc(Number(g.vigencia_dias) || 0)));
  const mal = revisarEval(g); // fuera de lo posible o a medias: se dice cuál es, nunca se recorta ni se borra en silencio
  if (mal.length) throw err(`${mal[0]!.mensaje}${mal.length > 1 ? ` Hay ${mal.length - 1} dato(s) más por revisar.` : ''}`);
  const v = valoresGuardar(g, await cfgBool('eval_aptitud_siempre', false));
  const ex = limpiarExtraEval(g.extra); // datos ampliados (jsonb): quirúrgicos, alergias, laborales, visión, hallazgos y referidos
  // «Apto» o sin conclusión no lleva restricciones: las marcadas antes salían en el certificado
  if (!v.aptitud || v.aptitud === 'apto') ex.aptitud_det = aptitudDetVacia();
  for (const c of COLS_EXTRA_EVAL) v[c] = JSON.stringify(ex[c]);
  v.sv_talla_unidad = ex.talla_unidad;
  const med = Number(g.medico_firma_id) || null, emp = Number(g.empresa_id) || null;

  if (estado === 'finalizado') await exigirFirma(q, med);
  // fin-13d (D1): firmar respeta el cobro de su orden (lo atendido sin factura no se firma, salvo urgente o crítico)
  if (estado === 'finalizado' && id) await exigirCobro(q, await ordenDe('evaluacion', id), 'firmar', 'La evaluación', p);
  if (!id) await exigirPuertaConOrden('la evaluación'); // fin-13 (H2): la nueva nace de su factura o de «Atender sin factura»
  const r = await tx(async (c) => {
    let previa: Fila | undefined, pid = Number(g.paciente_id) || 0;
    if (id) {
      previa = await uno<Fila>(`SELECT e.*, e.fecha_vencimiento::text AS fv, ${VERSION} AS version FROM clinico.evaluaciones e WHERE e.id = :id AND e.deleted_at IS NULL FOR UPDATE`, { id }, c);
      if (!previa) throw err('Evaluación no encontrada.', 404, 'no_encontrado');
      if (previa.estado === 'anulado') throw err('No se puede editar una evaluación anulada.', 409, 'anulada');
      if (previa.estado === 'finalizado') throw err('La evaluación está firmada: reábrela con su motivo para corregirla.', 409, 'firmada');
      // Dos personas con la misma evaluación abierta: el segundo guardado no borra en silencio lo del primero
      if (g.version !== undefined && g.version !== s(previa.version)) throw err('Otra persona guardó esta evaluación mientras la editabas.', 409, 'cambio_ajeno');
      pid = Number(previa.paciente_id);
      // Una firma guardada antes (ruta del CRM) se conserva si no se tocó
      if (!v.firma_paciente_img && s(g.valores?.firma_paciente_img) && s(g.valores?.firma_paciente_img) === s(previa.firma_paciente_img)) v.firma_paciente_img = previa.firma_paciente_img;
    } else if (!(await uno(`SELECT 1 FROM clinico.pacientes WHERE id = :id AND coalesce(activo, true) AND deleted_at IS NULL`, { id: pid }, c))) {
      throw err('Paciente no especificado.', 400);
    }
    casillasDeListas(v, ex, previa);
    const mantiene = previa && previa.estado === 'finalizado' && Number(previa.dias_vigencia) === dias && previa.fv;
    const fv = !dias || estado !== 'finalizado' ? null : mantiene ? s(previa!.fv) : s((await uno<{ f: string }>(`SELECT (current_date + :d::int)::text AS f`, { d: dias }, c))?.f);
    const datos: Fila = { ...v, estado, medico_firma_id: med, empresa_id: emp, dias_vigencia: dias || null, fecha_vencimiento: fv };
    // «Completar y firmar»: queda quién y cuándo (ya no se edita; para corregir se reabre con motivo)
    if (estado === 'finalizado') {
      if (!med) throw err('Elige el médico que firma la evaluación (sección «Médico, empresa y vigencia»).');
      const falta = faltaParaFirmar({ laboral: !!g.motivo?.cat?.includes('laboral'), aptitud: v.aptitud, firma: v.firma_paciente_img });
      if (falta.length) throw err(falta.map((x) => x.mensaje).join(' '), 400, falta[0]!.campo);
      Object.assign(datos, { firmado_en: new Date().toISOString(), firmado_por: q.uid });
      // doc-4a: la versión del diseño de la hoja con la que sale (null: la hoja de siempre)
      datos.diseno_id = (await disenoEnUso('evaluacion'))?.id ?? null;
      // el token del QR de verificación (evaluacion-3) se crea una sola vez: si se reabre y se vuelve a firmar, el QR impreso sigue valiendo
      if (!s(previa?.qr_token)) datos.qr_token = randomBytes(16).toString('hex');
    }
    const cols = Object.keys(datos).map(ident);
    let nuevoId = id, codigo = s(previa?.codigo);
    if (id) {
      await uno(`UPDATE clinico.evaluaciones SET ${cols.map((k) => `${k} = :${k}`).join(', ')}, actualizado_por = :u, actualizado_en = now() WHERE id = :id`, { ...datos, u: q.uid, id }, c);
    } else {
      codigo = await codigoNuevo(c);
      const todos = { ...datos, codigo, paciente_id: pid, medico_usuario_id: q.uid, creado_por: q.uid };
      const ks = Object.keys(todos).map(ident);
      nuevoId = Number((await uno<{ id: number }>(`INSERT INTO clinico.evaluaciones (${ks.join(', ')}, creado_en) VALUES (${ks.map((k) => `:${k}`).join(', ')}, now()) RETURNING id::int`, todos, c))!.id);
    }
    // Historial por sección: qué cambió en este guardado (y la firma, si se firmó)
    await registrarHistorial(c, nuevoId, q.uid, previa ? cambiosPorSeccion(previa, datos) : new Map(), estado === 'finalizado' ? { seccion: 'cierre', tipo: 'firma', nota: null } : undefined);
    const completadas = emp && g.guardar_empresa && puede(q, 'puede_ver_empresas') ? await completarEmpresa(c, emp, v) : 0;
    const version = s((await uno<{ v: string }>(`SELECT ${VERSION} AS v FROM clinico.evaluaciones e WHERE e.id = :id`, { id: nuevoId }, c))?.v);
    return { id: nuevoId, codigo, completadas, version };
  });
  await log(q, id ? 'editar_evaluacion' : 'crear_evaluacion', `Evaluación ${r.codigo} ${id ? 'actualizada' : 'creada'} (${estado}${estado === 'finalizado' ? ` a nombre del médico ID ${med}` : ''})`, p, r.id);
  if (r.completadas) await log(q, 'empresa_datos_desde_eval', `Empresa #${emp}: ${r.completadas} dato(s) de contacto completados desde la evaluación ${r.codigo}`, p, emp ?? undefined);
  // Firmada: lo que aporta pasa a la historia clínica del paciente, solo donde no hay dato (evaluacion-4)
  const hc = estado === 'finalizado' ? await prellenarHistoria(q, r.id, p) : null;
  const msg = estado === 'finalizado' ? 'Evaluación completada y firmada.' : id ? 'Borrador actualizado correctamente.' : 'Borrador guardado correctamente.';
  const txtHc = hc ? ` ${hc.nueva ? `Se creó la historia clínica ${hc.numero}` : `Historia clínica ${hc.numero} actualizada`} con lo que aporta la evaluación.` : '';
  return { ok: true, id: r.id, codigo: r.codigo, estado, msg: `${msg}${r.completadas ? ` Se completaron ${r.completadas} dato(s) en la ficha de la empresa.` : ''}${txtHc}`, empresa_completada: r.completadas, historia: hc, version: r.version };
}
