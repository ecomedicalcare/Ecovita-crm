import { FILTROS_RS0, rellenarVars, tienePermiso, type FiltrosRs } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, uno } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { correo } from '../agenda/avisos/canales';
import { adjunto } from '../evaluaciones/envios';
import { registrarLog } from '../perfil/registro';
import type { Quien } from './servicio';
import { exigirCobroRs } from './cobro';
import { fin13Activo } from '../clinico/ordenes';
import { cabeceraCorreo } from '../marco/identidad';

/**
 * «Enviar a la empresa» (M10, reporte-salud-2 + empresas-2; empresa-correo-actions.php › enviar con adjuntar_reporte del
 * CRM): el PDF de un reporte EMITIDO en modo «Para la empresa» (el interno nunca sale), con la plantilla de correo de
 * empresa y sus variables, a los correos de la empresa y/o de RR. HH. Queda en «Correos enviados» y en la bitácora.
 */
type Fila = Record<string, unknown>;
const s = (v: unknown) => (v == null ? '' : String(v));
const correoOk = (x: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x);
const exigir = (q: Quien) => {
  const p = (x: 'puede_ver_empresas' | 'puede_descargar_reporte_salud') => tienePermiso(q.claims.permisos, q.claims.rol, x);
  if (!p('puede_ver_empresas') || !p('puede_descargar_reporte_salud')) throw new HttpError(403, 'No tienes permiso para enviar el reporte a la empresa.', 'sin_permiso');
};

async function emitido(id: number) {
  const r = await uno<Fila>(`SELECT r.id::int, r.codigo, r.modo, r.anulado_en, r.empresa_id::int AS emp, r.filtros, coalesce((r.resumen->>'total')::int, 0) AS total,
      e.nombre, e.nombre_comercial, coalesce(e.email, '') AS email, coalesce(e.contacto_email, '') AS rrhh, e.contacto_nombre, e.contacto_cargo
    FROM ocupacional.reportes_salud r LEFT JOIN ocupacional.empresas e ON e.id = r.empresa_id AND e.deleted_at IS NULL WHERE r.id = :id AND r.deleted_at IS NULL`, { id });
  if (!r) throw new HttpError(404, 'Reporte emitido no encontrado.', 'no_encontrado');
  if (r.anulado_en) throw new HttpError(410, 'Ese reporte fue anulado: no se envía.', 'anulado');
  if (r.modo !== 'empresa') throw new HttpError(400, 'Solo se envía a la empresa un reporte emitido «Para la empresa».', 'modo');
  if (!r.emp || !r.nombre) throw new HttpError(400, 'El reporte no es de una sola empresa: emítelo filtrando por la empresa.', 'empresa');
  return r;
}
async function variables(r: Fila) {
  const nombre = s(r.nombre_comercial) || s(r.nombre), f = (r.filtros ?? {}) as Fila, x = (v: string) => v.split('-').reverse().join('/');
  const d = s(f.desde), h = s(f.hasta);
  return { empresa: nombre, contacto: s(r.contacto_nombre) || `equipo de ${nombre}`, cargo_contacto: s(r.contacto_cargo), clinica: await cfgTexto('clinic_name', 'Ecognia'),
    telefono_clinica: await cfgTexto('clinic_phone', ''), fecha: new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10).split('-').reverse().join('/'),
    periodo: d && h ? `del ${x(d)} al ${x(h)}` : d ? `desde el ${x(d)}` : h ? `hasta el ${x(h)}` : 'todo el historial',
    total_evaluaciones: String(r.total), total_evaluados: String(r.total), codigo: s(r.codigo) };
}

/** Correo de fábrica del reporte (si la clínica no tiene plantillas): habla del reporte, no de las evaluaciones sueltas. */
const PLANTILLA_RS_DEFECTO = {
  asunto: 'Reporte de salud ocupacional {codigo} — {empresa}',
  cuerpo: 'Buen día, {contacto}:\n\nReciba un cordial saludo de parte de {clinica}.\n\nAdjuntamos el reporte de salud ocupacional {codigo} de su personal ({periodo}), con {total_evaluados} evaluados.\n\nEl reporte resume información de salud confidencial. Le pedimos limitar su uso a los fines de salud ocupacional y resguardarlo con la debida reserva.\n\nAtentamente,\n{clinica}\n{telefono_clinica}',
};

/** Lo que el modal necesita: correos de la empresa, plantillas (las que adjuntan el reporte primero) y las variables. */
export async function contextoEnvioRs(q: Quien, id: number) {
  exigir(q);
  const r = await emitido(id);
  const plantillas = (await sel<Fila>(`SELECT id::int, nombre, asunto, cuerpo, coalesce(adjuntar_reporte, false) AS rep, coalesce(es_predeterminada, false) AS pre
    FROM ocupacional.plantillas_correo WHERE coalesce(activo, true) AND deleted_at IS NULL ORDER BY coalesce(adjuntar_reporte, false) DESC, es_predeterminada DESC NULLS LAST, nombre`))
    .map((x) => ({ id: Number(x.id), nombre: s(x.nombre), asunto: s(x.asunto), cuerpo: s(x.cuerpo), reporte: !!x.rep, predeterminada: !!x.pre }));
  return {
    codigo: s(r.codigo), empresa: s(r.nombre_comercial) || s(r.nombre), email: s(r.email), email_rrhh: s(r.rrhh), vars: await variables(r),
    plantillas: plantillas.length ? plantillas : [{ id: 0, nombre: 'Reporte de salud', ...PLANTILLA_RS_DEFECTO, reporte: true, predeterminada: true }],
    admin_email: await cfgTexto('clinic_email', ''),
  };
}

export async function enviarRs(q: Quien, c: Fila, p: Peticion) {
  exigir(q);
  const r = await emitido(Number(c.id) || 0);
  // fin-13 (D10): enviar a la empresa es entregar
  if ((await fin13Activo()) && !tienePermiso(q.claims.permisos, q.claims.rol, 'puede_entregar_documentos'))
    throw new HttpError(403, 'Para enviar el reporte a la empresa necesitas el permiso «Entregar informes y documentos».', 'sin_permiso');
  await exigirCobroRs({ ...FILTROS_RS0, ...(r.filtros as Partial<FiltrosRs>) }); // fin-13d: cada evaluación del reporte, entregable
  const para = [...new Set(s(c.para).split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean))];
  const malos = para.filter((x) => !correoOk(x));
  if (malos.length) throw new HttpError(400, `Correo(s) no válido(s): ${malos.join(', ')}`, 'correo');
  if (!para.length || para.length > 10) throw new HttpError(400, para.length ? 'Máximo 10 destinatarios por envío.' : 'Escribe al menos un correo de la empresa.', 'correo');
  const asuntoIn = s(c.asunto).trim(), cuerpoIn = s(c.cuerpo).trim();
  if (!asuntoIn || asuntoIn.length > 200) throw new HttpError(400, 'El asunto es obligatorio (máx. 200 caracteres).', 'asunto');
  if (!cuerpoIn || cuerpoIn.length > 8000) throw new HttpError(400, 'El mensaje es obligatorio (máx. 8000 caracteres).', 'cuerpo');
  const adj = adjunto(c.adjunto), vars = await variables(r);
  const asunto = rellenarVars(asuntoIn, vars).slice(0, 200), cuerpo = rellenarVars(cuerpoIn, vars).slice(0, 8000);
  const html = `<div style="font:14px/1.6 Arial,sans-serif;color:#1e293b">${await cabeceraCorreo()}${cuerpo.replace(/[<>&]/g, (x) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[x]!).replace(/\n/g, '<br>')}</div>`;
  const admin = c.copia_admin ? await cfgTexto('clinic_email', '') : '';
  let fallo = '';
  for (const d of [...para, ...(correoOk(admin) ? [admin] : [])]) { const x = await correo(d, vars.empresa, asunto, html, cuerpo, [adj]); if (!x.ok) { fallo = x.error ?? 'error'; break; } }
  await ej(`INSERT INTO ocupacional.correos_enviados (empresa_id, plantilla_id, destinatarios, asunto, adjunto_reporte, adjuntas_evaluaciones, ok, detalle, enviado_por, creado_en)
    VALUES (:emp, :pl, :d, :a, true, 0, :ok, :x, :u, now())`, { emp: r.emp, pl: Number(c.plantilla_id) || null, d: para.join(', ').slice(0, 500), a: asunto, ok: !fallo, x: (fallo || `Enviado · ${s(r.codigo)}`).slice(0, 255), u: q.uid });
  if (!fallo && c.guardar_email && !s(r.email).trim()) await ej(`UPDATE ocupacional.empresas SET email = :e WHERE id = :id AND coalesce(email, '') = ''`, { e: para[0], id: r.emp });
  await registrarLog(q.uid, 'enviar_correo_empresa', 'reporte_salud', `Reporte ${s(r.codigo)} a ${vars.empresa} (${para.join(', ')}): ${fallo ? `FALLÓ — ${fallo}` : 'OK'}`, p, { referencia: Number(r.id) });
  if (fallo) throw new HttpError(422, `No se pudo enviar a ${vars.empresa}: ${fallo}`, 'envio');
  return { mensaje: `Reporte ${s(r.codigo)} enviado a ${vars.empresa} (${para.join(', ')}).` };
}
