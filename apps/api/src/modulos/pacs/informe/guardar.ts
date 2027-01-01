import { exigirCobro, ordenDe } from '../../clinico/barrera';
import { randomBytes } from 'node:crypto';
import { aplanarCampos, hallazgoCriticoSchema, ladoDiscrepa, type EstadoInformePacs, type RespGuardarInformePacs } from '@ecovita/shared';
import { ej, fechaTexto, tx, uno } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { exigirFirma } from '../../medicos/autorizados';
import { err, exigir, id, log, puede, s, texto, type Entrada, type Quien } from '../comun';
import { disenoEnUso } from '../../docmed/diseno';
import { htmlSeguro, tieneTexto } from './html';
import { ladoDe } from '../estudio/candado';
import { abrirCritico } from './critico';
import { olvidarContadores } from '../../marco/contadores';
import { mapaFalta } from '../mapa/mapa';

/**
 * guardar_informe y reabrir_informe del CRM. Borrador (autoguardado y Ctrl+S) o «Firmar y finalizar»: al firmar exige
 * hallazgos, impresión y un médico firmante activo, guarda la versión (con motivo desde la v2), pasa el estudio a
 * «informado» y deja como intérprete al firmante. Un informe final no se pisa: hay que reabrirlo (→ «corregido»;
 * al volver a firmar sube la versión). Mejoras: un candado por estudio (dos guardados a la vez no crean dos informes
 * ni saltan versiones) y aviso si otra pestaña lo cambió después de abrirlo (`base`).
 */
type F = Record<string, unknown>;
const P = 'puede_informar_pacs';

export async function guardarInforme(q: Quien, i: Entrada, p: Peticion): Promise<RespGuardarInformePacs> {
  exigir(puede(q, P), 'No tienes permiso para informar estudios.');
  const estudioId = id(i.estudio_id), firmante = id(i.medico_firmante_id) || null, plantilla = id(i.plantilla_id) || null, fin = i.finalizar === true || i.finalizar === 1 || i.finalizar === '1';
  // inf-1 (plan-informe-pacs §A3): al firmar, los campos pasan a texto normal y la versión firmada queda fija.
  const limpio = (v: unknown) => (fin ? aplanarCampos(htmlSeguro(v)) : htmlSeguro(v));
  const t = { tecnica: limpio(i.tecnica), hallazgos: limpio(i.hallazgos), conclusion: limpio(i.conclusion), recomendaciones: limpio(i.recomendaciones) };
  if (!estudioId) throw err('ID de estudio requerido.');
  if (fin && !tieneTexto(t.hallazgos)) throw err('Los hallazgos son obligatorios para finalizar el informe.');
  if (fin && !tieneTexto(t.conclusion)) throw err('La impresión diagnóstica es obligatoria para finalizar el informe.');
  if (fin && !firmante) throw err('Selecciona el médico firmante para finalizar.');
  if (fin) await exigirFirma(q, firmante);
  // pacs-m2 · F1: un informe crítico se firma con el hallazgo escrito en una línea (nace el aviso pendiente)
  const critico = i.critico === true, critTxt = texto(i.critico_texto, 300).replace(/<[^>]*>/g, '');
  const hallazgo = fin && critico ? hallazgoCriticoSchema.safeParse(critTxt) : null;
  if (hallazgo && !hallazgo.success) throw err(hallazgo.error.issues[0]?.message ?? 'Escriba el hallazgo crítico.', 400, 'critico_texto');
  // pacs-m1 (PAC-16): el aviso del lado también lo revisa la API; firmar pese a él exige la confirmación del médico
  const discrepa = fin ? ladoDiscrepa(ladoDe((await uno<{ l: string | null }>('SELECT lado AS l FROM pacs.estudios WHERE id = :id', { id: estudioId }))?.l), Object.values(t).join(' ')) : null;
  if (discrepa && i.lado_confirmado !== true) throw err(discrepa, 409, 'lado_discrepa');
  // map-6 (D3 de Carlos: solo avisar): se cobró el mapeo y no hay mapa; firmar igual exige la confirmación del médico
  const sinMapa = fin && (await mapaFalta(estudioId));
  if (sinMapa && i.mapa_confirmado !== true) throw err('Este estudio trae el mapeo vascular cobrado y todavía no tiene su mapa.', 409, 'mapa_falta');
  if (fin) await exigirCobro(q, await ordenDe('pacs', estudioId), 'firmar', 'El informe de este estudio', p); // fin-13d (D1)

  const r = await tx(async (c) => {
    await ej('SELECT pg_advisory_xact_lock(hashtext(:k))', { k: `pacs_inf_${estudioId}` }, c);
    if (fin) await ej('SELECT pg_advisory_xact_lock(hashtext(:k))', { k: `pacs_imgs_${estudioId}` }, c); // pacs-m1: nadie cambia imágenes mientras se firma
    const e = await uno<F>('SELECT id::int, estado, numero_estudio AS num, confirmar_paciente AS cp FROM pacs.estudios WHERE id = :id AND deleted_at IS NULL', { id: estudioId }, c);
    if (!e) throw err('Estudio no encontrado.', 404, 'no_encontrado');
    // pacs-d3 (P0): imágenes unidas por el ID que escribió el técnico: primero se confirma el paciente
    if (fin && e.cp) throw err('Confirma el paciente antes de firmar: las imágenes llegaron con el número escrito en el ID del equipo.', 409, 'confirmar_paciente');
    if (e.estado === 'cancelado') throw err('El estudio está cancelado. Reábrelo antes de editar su informe.', 409, 'cancelado');
    if (firmante && !(await uno('SELECT 1 FROM clinico.medicos WHERE id = :id AND coalesce(activo, true) AND deleted_at IS NULL', { id: firmante }, c)))
      throw err('El médico firmante no es válido.');
    if (plantilla && !(await uno('SELECT 1 FROM pacs.plantillas_informe WHERE id = :id', { id: plantilla }, c))) throw err('La plantilla no existe.');
    const ex = await uno<F>(`SELECT id::int, coalesce(version, 1)::int AS v, estado_informe AS est, qr_token AS qr, to_char(coalesce(actualizado_en, creado_en), 'YYYY-MM-DD HH24:MI:SS.US') AS a
      FROM pacs.informes WHERE estudio_id = :e AND deleted_at IS NULL ORDER BY id DESC LIMIT 1`, { e: estudioId }, c);
    if (ex?.est === 'final') throw err('Este informe ya está firmado. Para cambiarlo usa «Corregir informe firmado».', 409, 'firmado');
    if (ex && s(i.base) && s(i.base) !== s(ex.a))
      throw err('Otra persona u otra pestaña guardó este informe después de que lo abriste. Recarga para ver la última versión.', 409, 'conflicto');
    const corrige = ex?.est === 'corregido';
    const estado: EstadoInformePacs = fin ? 'final' : corrige ? 'corregido' : 'borrador';
    const version = ex ? Number(ex.v) + (fin && corrige ? 1 : 0) : 1;
    // doc-4a: al firmar, la versión del diseño de la hoja con la que sale (null: la hoja de siempre)
    const v = { ...t, crit: critico, ctx: critTxt || null, f: firmante, pl: plantilla, est: estado, fin, ver: version, u: q.uid, dis: fin ? (await disenoEnUso('informe_pacs'))?.id ?? null : null };
    // pacs-m1 (PAC-3): cada versión firmada con su QR; la v1 conserva el que ya tenía el informe
    const qr0 = randomBytes(20).toString('hex');
    const qrVer = !fin ? null : version === 1 && s(ex?.qr) ? s(ex?.qr) : qr0;
    let infId = Number(ex?.id) || 0;
    if (ex) await ej(`UPDATE pacs.informes SET medico_firmante_id = :f, plantilla_id = :pl, tecnica = :tecnica, hallazgos = :hallazgos, conclusion = :conclusion,
        recomendaciones = :recomendaciones, critico = :crit, critico_texto = :ctx, estado_informe = :est, firmado_en = CASE WHEN :fin THEN now() END, diseno_id = :dis, version = :ver, qr_token = coalesce(:qrv, qr_token), actualizado_por = :u WHERE id = :id`, { ...v, qrv: qrVer, id: infId }, c);
    else infId = Number((await uno<F>(`INSERT INTO pacs.informes (estudio_id, medico_firmante_id, plantilla_id, tecnica, hallazgos, conclusion, recomendaciones, critico, critico_texto, estado_informe,
        firmado_en, diseno_id, version, qr_token, token_pub, creado_por, creado_en) VALUES (:e, :f, :pl, :tecnica, :hallazgos, :conclusion, :recomendaciones, :crit, :ctx, :est,
        CASE WHEN :fin THEN now() END, :dis, 1, :qr, :pub, :u, now()) RETURNING id::int`, { ...v, e: estudioId, qr: qr0, pub: randomBytes(16).toString('hex') }, c))?.id);
    if ('medico_solicitante_texto' in i || 'indicacion_clinica' in i)
      await ej('UPDATE pacs.estudios SET medico_solicitante_texto = :s, indicacion_clinica = :i WHERE id = :id', { s: texto(i.medico_solicitante_texto, 150).replace(/<[^>]*>/g, '') || null,
        i: texto(i.indicacion_clinica, 5000).replace(/<[^>]*>/g, ''), id: estudioId }, c);
    if (fin) {
      const motivo = version > 1 ? (texto(i.motivo_cambio, 255).replace(/<[^>]*>/g, '') || 'Corrección del informe firmado') : null;
      // pacs-m1 (PAC-2): la versión guarda qué imágenes y collages llevaba al firmarse
      await ej(`INSERT INTO pacs.informes_versiones (informe_id, estudio_id, version, tecnica, hallazgos, conclusion, recomendaciones, medico_firmante_id, estado_informe,
          firmado_en, guardado_por, motivo_cambio, qr_token, archivos, creado_en) VALUES (:inf, :e, :ver, :tecnica, :hallazgos, :conclusion, :recomendaciones, :f, 'final', now(), :u, :mot, :qrv,
          (SELECT coalesce(array_agg(a.id ORDER BY a.orden, a.id), '{}') FROM pacs.archivos a WHERE a.estudio_id = :e AND a.deleted_at IS NULL), now())`,
        { ...v, inf: infId, e: estudioId, mot: motivo, qrv: qrVer }, c);
      await ej(`UPDATE pacs.estudios SET estado = 'informado', fecha_informe = now(), fecha_realizacion = coalesce(fecha_realizacion, now()), medico_interpreta_id = :f,
          actualizado_por = :u WHERE id = :id`, { f: firmante, u: q.uid, id: estudioId }, c);
      if (hallazgo?.success) await abrirCritico(c, { estudio: estudioId, informe: infId, version, hallazgo: hallazgo.data, uid: q.uid });
      // map-1 (I4): el mapa vascular se congela con la firma; corregirlo crea otra versión con motivo
      await ej('UPDATE pacs.mapas SET congelado = true, actualizado_por = :u WHERE estudio_id = :id AND deleted_at IS NULL AND NOT congelado', { u: q.uid, id: estudioId }, c);
    }
    const a = await uno<F>(`SELECT to_char(coalesce(actualizado_en, creado_en), 'YYYY-MM-DD HH24:MI:SS.US') AS a FROM pacs.informes WHERE id = :id`, { id: infId }, c);
    return { estado, version, num: s(e.num), base: s(a?.a) };
  });
  if (hallazgo?.success) olvidarContadores();
  await log(q, 'pacs_informe', `Informe del estudio ${r.num} — ${fin ? `firmado (v${r.version}) a nombre del médico ID ${firmante}` : 'borrador'}${hallazgo?.success ? ` · HALLAZGO CRÍTICO: ${hallazgo.data}` : ''}${discrepa ? ` · el médico confirmó el lado pese al aviso: ${discrepa}` : ''}${sinMapa ? ' · firmado sin el mapa vascular cobrado' : ''}`, p, estudioId);
  return { ok: true, msg: fin ? (hallazgo?.success ? 'Informe firmado. Avise ahora el hallazgo crítico al médico.' : 'Informe firmado y finalizado.') : 'Borrador guardado.', estado: r.estado, version: r.version, finalizado: fin,
    guardado: fechaTexto(new Date()).slice(11, 16), base: r.base };
}

export async function reabrirInforme(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, P), 'No tienes permiso para informar estudios.');
  const estudioId = id(i.estudio_id);
  if (!estudioId) throw err('ID de estudio requerido.');
  const num = await tx(async (c) => {
    await ej('SELECT pg_advisory_xact_lock(hashtext(:k))', { k: `pacs_inf_${estudioId}` }, c);
    const inf = await uno<F>(`SELECT pi.id::int, pi.estado_informe AS est, pe.estado, pe.numero_estudio AS num FROM pacs.informes pi JOIN pacs.estudios pe ON pe.id = pi.estudio_id
      WHERE pi.estudio_id = :e AND pi.deleted_at IS NULL AND pe.deleted_at IS NULL ORDER BY pi.id DESC LIMIT 1`, { e: estudioId }, c);
    if (!inf) throw err('No existe informe para este estudio.', 404, 'no_encontrado');
    if (inf.est !== 'final') throw err('Solo se pueden re-editar informes firmados.', 409, 'no_final');
    if (inf.estado === 'cancelado') throw err('El estudio está cancelado. Reábrelo desde el visor primero.', 409, 'cancelado');
    await ej(`UPDATE pacs.informes SET estado_informe = 'corregido', firmado_en = NULL, actualizado_por = :u WHERE id = :id`, { u: q.uid, id: inf.id }, c);
    await ej(`UPDATE pacs.estudios SET estado = 'completado', actualizado_por = :u WHERE id = :id`, { u: q.uid, id: estudioId }, c);
    return s(inf.num);
  });
  await log(q, 'pacs_reabrir', `Informe del estudio ${num} reabierto para corrección`, p, estudioId);
  return { ok: true, msg: 'Informe reabierto para corrección.' };
}
