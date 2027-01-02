import { conAuth } from '@/lib/auth/guard';
import { leerObjeto } from '@/lib/cuerpo';
import { porAccion } from '@/lib/esquema';
import { guardarUmbrales, historial, reabrir } from '@/modulos/evaluaciones/firma';
import { cie10Eval } from '@/modulos/evaluaciones/cie10';
import { HttpError, json } from '@/lib/http';
import { esquemasEvaluaciones, TOPE_ENVIO } from '@/modulos/evaluaciones/esquemas';
import { peticionDe } from '@/modulos/acceso/peticion';
import { leerYAnotar } from '@/modulos/acceso/vistas-clinicas';
import type { Quien } from '@/modulos/evaluaciones/comun';
import { eliminar, eliminarMasivo, eliminarTodo } from '@/modulos/evaluaciones/escribir';
import { lista, opciones, pacientes, pulso } from '@/modulos/evaluaciones/leer';
import { lineaTiempo } from '@/modulos/evaluaciones/linea';
import { firmaMedico, leerForm } from '@/modulos/evaluaciones/form';
import { guardar } from '@/modulos/evaluaciones/guardar';
import { ponerSubcategoria, subcategoriasEval } from '@/modulos/evaluaciones/agenda';
import { pdfCtx, pdfLog } from '@/modulos/evaluaciones/pdf';
import { textoCorreoEval } from '@/modulos/evaluaciones/correo';
import { correoPaciente, enviarEmpresa, idsZip, previaEmpresas, whatsappPaciente, zipLog } from '@/modulos/evaluaciones/envios';
import { eliminar as quitarArchivo, listar as archivos, subir, ver as verArchivo } from '@/modulos/evaluaciones/archivos';
import { estadoIa, extraerIa, extraerLocal, ponerIa } from '@/modulos/evaluaciones/extraer';
import type { GuardarEval } from '@ecovita/shared';
import { invalidarReporteSalud } from '@/modulos/reporte-salud/servicio';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };
const FILTROS = ['q', 'tab', 'estado', 'vigencia', 'desde', 'hasta', 'medico', 'empresa', 'paciente', 'evolucion', 'consentimiento', 'page'];

/** GET /api/evaluaciones/:accion — lista, pulso y panel lateral (puede_ver_evaluaciones). */
export const GET = conAuth<P>('puede_ver_evaluaciones', async (req, ctx, { accion }) => {
  const s = new URL(req.url).searchParams, q: Quien = { uid: ctx.usuarioId, claims: ctx.claims };
  const id = Number(s.get('id')) || 0;
  const f = Object.fromEntries(FILTROS.map((k) => [k, s.get(k)]));
  const r: Record<string, () => Promise<unknown>> = {
    opciones: () => opciones(q),
    lista: () => lista(f),
    pulso: () => pulso(f),
    pacientes: () => pacientes(s.get('q') ?? ''),
    form: () => leerYAnotar(q.uid, 'evaluacion_ver', peticionDe(req), leerForm(q, id, Number(s.get('paciente_id')) || 0, s.get('modo') === 'editar'), () => id),
    firma_medico: () => firmaMedico(Number(s.get('id')) || 0),
    pdf_ctx: () => leerYAnotar(q.uid, 'evaluacion_pdf_datos', peticionDe(req), pdfCtx(q, id, Number(s.get('medico')) || 0), () => id),
    cie10: () => cie10Eval(s.get('q') ?? ''),
    historial: () => historial(Number(s.get('id')) || 0, (s.get('sec') ?? '').replace(/[^a-z]/g, '').slice(0, 20)),
    subcategorias: () => subcategoriasEval(q),
    texto_correo: () => textoCorreoEval(Number(s.get('id')) || 0, new URL(req.url).origin),
    linea_tiempo: () => lineaTiempo(Number(s.get('paciente_id')) || 0, Number(s.get('eval_id')) || 0),
  };
  // El archivo sale tal cual (no JSON), con sesión, permiso y bitácora; nunca por URL pública
  if (accion === 'archivo') return verArchivo(q, Number(s.get('id')) || 0, s.get('descargar') === '1', peticionDe(req));
  if (accion === 'archivos') return json(await archivos(Number(s.get('id')) || 0), SIN_CACHE);
  if (accion === 'ia_estado') return json(await estadoIa(q), SIN_CACHE);
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

/** POST /api/evaluaciones/:accion — guardar, papelera, estudios adjuntos y su lectura (cada acción revisa su permiso y queda en la bitácora). */
export const POST = conAuth<P>('puede_ver_evaluaciones', async (req, ctx, { accion }) => {
  const p = peticionDe(req), q: Quien = { uid: ctx.usuarioId, claims: ctx.claims };
  if (accion === 'subir_archivo') { // multipart: id, categoria y el archivo
    const fd = await req.formData().catch(() => null), a = fd?.get('archivo');
    if (!fd || !(a instanceof File)) throw new HttpError(400, 'Falta el archivo.', 'archivo');
    return json(await subir(q, Number(fd.get('id')) || 0, String(fd.get('categoria') ?? ''), a, p), SIN_CACHE);
  }
  const i = porAccion(esquemasEvaluaciones, accion, await leerObjeto(req, accion === 'enviar_correo' || accion === 'empresa_enviar' ? TOPE_ENVIO : 5_000_000));
  const w: Record<string, () => Promise<unknown>> = {
    guardar: () => guardar(q, i as unknown as GuardarEval, p),
    eliminar: () => eliminar(q, i, p),
    eliminar_masivo: () => eliminarMasivo(q, i, p),
    eliminar_todo: () => eliminarTodo(q, i, p),
    quitar_archivo: () => quitarArchivo(q, Number(i.id) || 0, p),
    extraer: () => extraerLocal(q, Number(i.id) || 0, p),
    pdf_log: () => pdfLog(q, i, p),
    enviar_correo: () => correoPaciente(q, i, p, new URL(req.url).origin),
    enviar_whatsapp: () => whatsappPaciente(q, i, p, new URL(req.url).origin),
    zip_ids: () => idsZip(q, i),
    zip_log: () => zipLog(q, i, p),
    empresas_previa: () => previaEmpresas(q, i),
    empresa_enviar: () => enviarEmpresa(q, i, p),
    extraer_ia: () => extraerIa(q, Number(i.id) || 0, p),
    reabrir: () => reabrir(q, i, p),
    umbrales: () => guardarUmbrales(q, i, p),
    subcategoria: () => ponerSubcategoria(q, i, p),
    ia_config: () => ponerIa(q, i.activa === true, p),
  };
  const r = await w[accion]!();
  // Firmar, reabrir o borrar cambia el Reporte de salud: se recalcula en la próxima consulta (caché de 60 s)
  if (['guardar', 'reabrir', 'eliminar', 'eliminar_masivo', 'eliminar_todo'].includes(accion)) invalidarReporteSalud();
  return json(r, SIN_CACHE);
});
