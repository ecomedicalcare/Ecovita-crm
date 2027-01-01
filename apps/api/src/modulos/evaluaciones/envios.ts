import { exigirCobro, ordenDe } from '../clinico/barrera';
import { PLANTILLA_EMPRESA_DEFECTO, rellenarVars, type DocEnvioEval, type GrupoEmpresaEval, type PreviaEmpresasEval, rutaValidar } from '@ecovita/shared';
import { ej, sel, uno } from '@/lib/pg';
import { topeEnvios } from '@/lib/tope-envios';
import { cfgTexto } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { correo, e164, whatsapp } from '../agenda/avisos/canales';
import { baseUrl } from '../docmed/envio';
import { conTab, err, exigir, filtros, log, puede, s, type Quien } from './comun';
import { cabeceraCorreo } from '../marco/identidad';
import { correoModal, textoModal } from '../correos-motor/modal';
import { varsEval } from './correo';

/**
 * evaluacion-3 parte 2 · envíos (enviar_email, generar_zip y empresa-correo-actions.php del CRM). El PDF y el ZIP los
 * arma el navegador con el mismo documento; aquí se valida todo (permiso, estado, que las evaluaciones sean de esa
 * empresa y lo que autorizó cada paciente), se envía y queda la traza (bitácora y ocupacional.correos_enviados).
 */
type I = Record<string, unknown>;
const MAX_MB = 18, MAX_EVAL = 100;
const correoOk = (x: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x);

/** Adjunto en base64 → bytes, comprobando que de verdad es un PDF o un ZIP y su tamaño. */
export function adjunto(a: unknown, max = MAX_MB) {
  const o = (a && typeof a === 'object' ? a : {}) as I, b64 = s(o.b64), nombre = s(o.nombre).replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 120);
  const b = /^[A-Za-z0-9+/=]+$/.test(b64) ? Buffer.from(b64, 'base64') : null;
  const tipo = b?.subarray(0, 5).toString() === '%PDF-' ? 'application/pdf' : b && b[0] === 0x50 && b[1] === 0x4b ? 'application/zip' : '';
  if (!b || !tipo || b.length < 300) throw err('No se pudo preparar el archivo adjunto.');
  if (b.length > max * 1048576) throw err(`El adjunto pasa de ${max} MB. Envía por partes (menos evaluaciones o un rango de fechas más corto).`);
  return { filename: nombre || (tipo === 'application/pdf' ? 'evaluacion.pdf' : 'evaluaciones.zip'), content: b, contentType: tipo };
}

async function evaluacion(q: Quien, id: number, p: Peticion) {
  const e = await uno<I>(`SELECT e.id::int, e.codigo, e.estado, e.qr_token, e.orden_id::int AS orden, p.nombre AS pn, coalesce(p.apellido, '') AS pa, p.email, p.telefono AS tel
    FROM clinico.evaluaciones e JOIN clinico.pacientes p ON p.id = e.paciente_id WHERE e.id = :id AND e.deleted_at IS NULL`, { id });
  if (!e) throw err('Evaluación no encontrada.', 404, 'no_encontrado');
  if (e.estado !== 'finalizado') throw err('Solo se envían evaluaciones firmadas («Completar y firmar»).');
  await exigirCobro(q, Number(e.orden) || null, 'entregar', 'La evaluación', p); // fin-13d (D1, D10)
  return e;
}

/** Correo al paciente con el expediente y/o el certificado de aptitud (enviar_email del CRM, que mandaba solo el expediente). */
export async function correoPaciente(q: Quien, i: I, p: Peticion, origen: string) {
  exigir(puede(q, 'puede_ver_evaluaciones'));
  const e = await evaluacion(q, Number(i.id) || 0, p), para = s(i.destino).trim() || s(e.email);
  if (!correoOk(para)) throw err(para ? `El correo no es válido: ${para}` : 'El paciente no tiene correo registrado. Escríbelo.');
  const adj = (Array.isArray(i.adjuntos) ? i.adjuntos : []).slice(0, 2).map((a) => adjunto(a, 12));
  if (!adj.length) throw err('Elige qué documento enviar.');
  const clinica = await cfgTexto('clinic_name', 'Ecognia'), tel = await cfgTexto('clinic_phone', ''), pac = `${s(e.pn)} ${s(e.pa)}`.trim();
  // doc-5c (C2): con la plantilla publicada sale su diseño; si se cambió el texto en el modal, sale lo escrito con ese diseño
  const pub = await correoModal('evaluacion', await varsEval(e, origen), { asunto: s(i.asunto).slice(0, 200), cuerpo: s(i.cuerpo).slice(0, 8000) });
  const asunto = pub?.asunto || (s(i.asunto).trim() || `Su evaluación médica ${s(e.codigo)} — ${clinica}`).slice(0, 200);
  const cuerpo = (s(i.cuerpo).trim() || `Estimado/a ${pac}:\n\nLe enviamos adjunta su evaluación médica ${s(e.codigo)}.\n\nEste documento contiene información médica confidencial.\n\nAtentamente,\n${clinica}\n${tel}`).slice(0, 8000);
  const html = pub?.html ?? `<div style="font:14px/1.6 Arial,sans-serif;color:#1e293b">${await cabeceraCorreo()}${cuerpo.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[c]!).replace(/\n/g, '<br>')}</div>`;
  await topeEnvios(q.uid, 'evaluaciones');
  const r = await correo(para, pac, asunto, html, pub?.texto ?? cuerpo, adj);
  await log(q, 'enviar_correo_evaluacion', `Evaluación ${s(e.codigo)} enviada por correo a ${para} (${adj.map((a) => a.filename).join(', ')}): ${r.ok ? 'OK' : `FALLÓ — ${r.error}`}`, p, Number(e.id));
  if (!r.ok) throw err(`No se pudo enviar: ${r.error ?? 'error'}`, 422, 'envio');
  return { ok: true, msg: `Evaluación enviada a ${para}` };
}

/** WhatsApp al paciente con el enlace de verificación (sin datos clínicos): API si está configurada, si no se abre WhatsApp. */
export async function whatsappPaciente(q: Quien, i: I, p: Peticion, origen: string) {
  exigir(puede(q, 'puede_ver_evaluaciones'));
  const e = await evaluacion(q, Number(i.id) || 0, p), tel = e164(s(i.destino).trim() || s(e.tel));
  if (!tel) throw err('El paciente no tiene un teléfono válido. Escríbelo.');
  if (!s(e.qr_token)) throw err('Esta evaluación no tiene código de verificación: vuelve a firmarla.');
  const enlace = `${baseUrl(origen)}${rutaValidar('evaluacion', s(e.qr_token))}`;
  const propio = (await textoModal('evaluacion', await varsEval(e, origen)))?.whatsapp.trim(); // doc-5c (C5): el enlace va al final
  const msg = propio ? `${propio} ${enlace}` : `Hola ${s(e.pn)}, su evaluación médica ${s(e.codigo)} ya está completada. Puede verificarla aquí: ${enlace}`;
  const api = !!(await cfgTexto('whatsapp_api_token')).trim() && !!(await cfgTexto('whatsapp_phone_number_id')).trim();
  await topeEnvios(q.uid, 'evaluaciones');
  const enviado = api && (await whatsapp(null, tel, {}, 'evaluacion', msg)).ok;
  await log(q, 'enviar_whatsapp_evaluacion', `Evaluación ${s(e.codigo)} por WhatsApp a ${tel}: ${enviado ? 'API' : 'abierto en WhatsApp'}`, p, Number(e.id));
  return enviado ? { ok: true, msg: `Enviado por WhatsApp a ${tel}`, abrir: null } : { ok: true, msg: 'WhatsApp abierto con el mensaje listo: solo pulsa enviar.', abrir: `https://wa.me/${tel.slice(1)}?text=${encodeURIComponent(msg)}` };
}

/** Las evaluaciones firmadas de la selección (≤ 50) o de todo el filtro (≤ 100): ZIP y envío a empresas. */
async function filas(i: I, extra = '') {
  const ids = (Array.isArray(i.ids) ? i.ids : []).map(Number).filter((x) => x > 0).slice(0, 50);
  const { where, p } = ids.length ? { where: 'e.deleted_at IS NULL AND e.id = ANY(:ids::bigint[])', p: { ids } } : i.todo ? filtros(conTab((i.f ?? {}) as Record<string, string | null>)) : { where: 'false', p: {} };
  if (!ids.length && !i.todo) throw err('Selecciona evaluaciones o usa «todo el filtro».');
  return sel<I>(`SELECT e.id::int, e.codigo, e.estado, e.empresa_id::int AS emp, coalesce(e.aut_estudios, false) AS ae, coalesce(e.aut_aptitud, false) AS aa, coalesce(e.aut_no_autoriza, false) AS an,
      p.nombre AS pn, coalesce(p.apellido, '') AS pa${extra}
    FROM clinico.evaluaciones e JOIN clinico.pacientes p ON p.id = e.paciente_id WHERE ${where} ORDER BY e.creado_en DESC LIMIT ${ids.length ? 50 : MAX_EVAL + 1}`, p);
}
export async function idsZip(q: Quien, i: I) {
  exigir(puede(q, 'puede_ver_evaluaciones'));
  const f = await filas(i), fin = f.filter((r) => r.estado === 'finalizado');
  return { ids: fin.slice(0, MAX_EVAL).map((r) => Number(r.id)), omitidas: f.length - fin.length, tope: fin.length > MAX_EVAL };
}
export async function zipLog(q: Quien, i: I, p: Peticion) {
  await log(q, 'zip_evaluaciones', `ZIP de ${Number(i.n) || 0} evaluación(es) descargado`, p);
  return { ok: true };
}

/** Lo que va a la empresa según la autorización del paciente; `confirmo` lo incluye todo como expediente. */
export const docDe = (r: I, confirmo: boolean): [DocEnvioEval | null, string] =>
  r.an && !confirmo ? [null, 'No autorizó el envío a la empresa'] : r.ae || confirmo ? ['expediente', r.ae ? 'Autorizó los estudios' : 'Incluida con confirmación'] : r.aa ? ['aptitud', 'Solo autorizó la aptitud'] : [null, 'Sin autorización registrada'];

async function variables(emp: I, n: number, periodo: string) {
  const nombre = s(emp.nombre_comercial) || s(emp.nombre);
  return { empresa: nombre, contacto: s(emp.contacto_nombre) || `equipo de ${nombre}`, cargo_contacto: s(emp.contacto_cargo), clinica: await cfgTexto('clinic_name', 'Ecognia'),
    telefono_clinica: await cfgTexto('clinic_phone', ''), fecha: new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10).split('-').reverse().join('/'), periodo,
    total_evaluaciones: String(n), total_evaluados: String(n) };
}
const periodoTxt = (f: I) => { const d = s((f as I).desde), h = s((f as I).hasta), x = (v: string) => v.split('-').reverse().join('/');
  return d && h ? `del ${x(d)} al ${x(h)}` : d ? `desde el ${x(d)}` : h ? `hasta el ${x(h)}` : 'todo el historial'; };

export async function previaEmpresas(q: Quien, i: I): Promise<PreviaEmpresasEval> {
  exigir(puede(q, 'puede_ver_evaluaciones') && puede(q, 'puede_ver_empresas'), 'No tienes permiso para enviar a empresas.');
  const f = await filas(i), grupos = new Map<number, GrupoEmpresaEval>();
  let sin = 0, noFin = 0;
  const emps = new Map((await sel<I>(`SELECT id::int, nombre, nombre_comercial, coalesce(email, '') AS email, coalesce(contacto_email, '') AS rrhh, contacto_nombre, contacto_cargo FROM ocupacional.empresas WHERE deleted_at IS NULL`)).map((e) => [Number(e.id), e]));
  for (const r of f.slice(0, MAX_EVAL * 3)) {
    if (r.estado !== 'finalizado') { noFin++; continue; }
    const emp = emps.get(Number(r.emp));
    if (!emp) { sin++; continue; }
    const id = Number(emp.id);
    if (!grupos.has(id)) grupos.set(id, { empresa_id: id, nombre: s(emp.nombre_comercial) || s(emp.nombre), email: s(emp.email), email_rrhh: s(emp.rrhh), contacto: s(emp.contacto_nombre), evaluaciones: [], vars: {} });
    const [doc, motivo] = docDe(r, false);
    grupos.get(id)!.evaluaciones.push({ id: Number(r.id), codigo: s(r.codigo), paciente: `${s(r.pn)} ${s(r.pa)}`.trim(), doc, motivo });
  }
  for (const g of grupos.values()) g.vars = await variables(emps.get(g.empresa_id)!, g.evaluaciones.length, periodoTxt((i.f ?? {}) as I));
  const plantillas = (await sel<I>(`SELECT id::int, nombre, asunto, cuerpo, coalesce(adjuntar_evaluaciones, false) AS ev, coalesce(es_predeterminada, false) AS pre
    FROM ocupacional.plantillas_correo WHERE coalesce(activo, true) AND deleted_at IS NULL ORDER BY es_predeterminada DESC NULLS LAST, nombre`)).map((x) => ({
    id: Number(x.id), nombre: s(x.nombre), asunto: s(x.asunto), cuerpo: s(x.cuerpo), adjuntar_evaluaciones: !!x.ev, predeterminada: !!x.pre }));
  return { grupos: [...grupos.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')), sin_empresa: sin, no_finalizadas: noFin,
    plantillas: plantillas.length ? plantillas : [{ id: 0, nombre: 'Evaluaciones médicas', ...PLANTILLA_EMPRESA_DEFECTO, adjuntar_evaluaciones: true, predeterminada: true }],
    admin_email: await cfgTexto('clinic_email', ''), max_evaluaciones: MAX_EVAL, max_mb: MAX_MB };
}

/** Envía a UNA empresa (el navegador la llama una vez por empresa, con su barra de progreso). */
export async function enviarEmpresa(q: Quien, i: I, p: Peticion) {
  exigir(puede(q, 'puede_ver_evaluaciones') && puede(q, 'puede_ver_empresas'), 'No tienes permiso para enviar a empresas.');
  const empId = Number(i.empresa_id) || 0, confirmo = i.confirmo === true;
  const emp = await uno<I>(`SELECT id::int, nombre, nombre_comercial, email, contacto_nombre, contacto_cargo FROM ocupacional.empresas WHERE id = :id AND deleted_at IS NULL`, { id: empId });
  if (!emp) throw err('Empresa no encontrada.', 404, 'no_encontrado');
  const para = [...new Set(s(i.para).split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean))];
  const malos = para.filter((x) => !correoOk(x));
  if (malos.length) throw err(`Correo(s) no válido(s): ${malos.join(', ')}`);
  if (!para.length || para.length > 10) throw err(para.length ? 'Máximo 10 destinatarios por envío.' : 'Escribe al menos un correo de la empresa.');
  // Las evaluaciones salen del servidor: de esta empresa, firmadas y con lo que cada paciente autorizó
  const ids = (Array.isArray(i.ids) ? i.ids : []).map(Number).filter((x) => x > 0).slice(0, MAX_EVAL);
  const ok = (await sel<I>(`SELECT e.id::int, e.codigo, coalesce(e.aut_estudios, false) AS ae, coalesce(e.aut_aptitud, false) AS aa, coalesce(e.aut_no_autoriza, false) AS an
    FROM clinico.evaluaciones e WHERE e.id = ANY(:ids::bigint[]) AND e.empresa_id = :emp AND e.estado = 'finalizado' AND e.deleted_at IS NULL`, { ids, emp: empId }))
    .filter((r) => docDe(r, confirmo)[0]);
  if (!ok.length || ok.length !== ids.length) throw err('Alguna evaluación no es de esta empresa, no está firmada o el paciente no autorizó el envío.');
  for (const r of ok) await exigirCobro(q, await ordenDe('evaluacion', Number(r.id)), 'entregar', `La evaluación ${s(r.codigo)}`, p); // fin-13d
  const adj = adjunto(i.adjunto);
  const pl = Number(i.plantilla_id) ? await uno<I>(`SELECT asunto, cuerpo FROM ocupacional.plantillas_correo WHERE id = :id AND deleted_at IS NULL`, { id: Number(i.plantilla_id) }) : null;
  const vars = await variables(emp, ok.length, periodoTxt((i.f ?? {}) as I));
  const asunto = rellenarVars(s(pl?.asunto) || PLANTILLA_EMPRESA_DEFECTO.asunto, vars).slice(0, 200), cuerpo = rellenarVars(s(pl?.cuerpo) || PLANTILLA_EMPRESA_DEFECTO.cuerpo, vars).slice(0, 8000);
  const html = `<div style="font:14px/1.6 Arial,sans-serif;color:#1e293b">${await cabeceraCorreo()}${cuerpo.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[c]!).replace(/\n/g, '<br>')}</div>`;
  const admin = i.copia_admin ? await cfgTexto('clinic_email', '') : '';
  await topeEnvios(q.uid, 'evaluaciones');
  let fallo = '';
  for (const d of [...para, ...(correoOk(admin) ? [admin] : [])]) { const r = await correo(d, vars.empresa, asunto, html, cuerpo, [adj]); if (!r.ok) { fallo = r.error ?? 'error'; break; } }
  await ej(`INSERT INTO ocupacional.correos_enviados (empresa_id, plantilla_id, destinatarios, asunto, adjunto_reporte, adjuntas_evaluaciones, ok, detalle, enviado_por, creado_en)
    VALUES (:emp, :pl, :d, :a, false, :n, :ok, :x, :u, now())`, { emp: empId, pl: Number(i.plantilla_id) || null, d: para.join(', ').slice(0, 500), a: asunto, n: ok.length, ok: !fallo, x: (fallo || 'Enviado').slice(0, 255), u: q.uid });
  if (!fallo && i.guardar_email && !s(emp.email).trim()) await ej(`UPDATE ocupacional.empresas SET email = :e WHERE id = :id AND coalesce(email, '') = ''`, { e: para[0], id: empId });
  await log(q, 'enviar_correo_empresa', `Correo a ${vars.empresa} (${para.join(', ')}) con ${ok.length} evaluación(es)${confirmo ? ' (incluidas con confirmación)' : ''}: ${fallo ? `FALLÓ — ${fallo}` : 'OK'} · ${ok.map((r) => s(r.codigo)).join(', ')}`, p);
  if (fallo) throw err(`No se pudo enviar a ${vars.empresa}: ${fallo}`, 422, 'envio');
  return { ok: true, msg: `Enviado a ${vars.empresa} (${para.join(', ')})` };
}
