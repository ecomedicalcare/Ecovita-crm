import { conAuth } from '@/lib/auth/guard';
import { leerObjeto } from '@/lib/cuerpo';
import { porAccion } from '@/lib/esquema';
import { HttpError, json } from '@/lib/http';
import { esquemasMedicoLegales, TOPE_PDF_DL } from '@/modulos/medicolegal/esquemas';
import { peticionDe } from '@/modulos/acceso/peticion';
import { archivoCrm } from '@/modulos/docmed/archivo';
import { log, type Quien } from '@/modulos/medicolegal/comun';
import { anular, crearPendiente, guardarFirma, papelera, registrarEvento, restaurar, revocar } from '@/modulos/medicolegal/escribir';
import { buscarPacientes, detalle, filasExport, lista, opcionesBandeja } from '@/modulos/medicolegal/leer';
import { cfgPdf, clinicaDl, opcionesDl } from '@/modulos/medicolegal/opciones';
import { prepararFirma } from '@/modulos/medicolegal/firma';
import { activarPlantilla, eliminarPlantilla, guardarPlantilla, listaPlantillas, ordenPlantillas, unaPlantilla } from '@/modulos/medicolegal/plantillas';
import { enviarCorreo, pdfDatos } from '@/modulos/medicolegal/pdf';
import { stats } from '@/modulos/medicolegal/stats';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };
const FILTROS = ['q', 'estado', 'tipo', 'proc', 'medico', 'desde', 'hasta', 'firmante', 'modo', 'orden', 'per', 'page', 'paciente'];

/** GET /api/medico-legales/:accion — lecturas (puede_ver_documentos_legales). */
export const GET = conAuth<P>('puede_ver_documentos_legales', async (req, ctx, { accion }) => {
  const u = new URL(req.url), s = u.searchParams, q: Quien = { uid: ctx.usuarioId, claims: ctx.claims };
  const f = Object.fromEntries(FILTROS.map((k) => [k, s.get(k)]));
  if (accion === 'archivo') return archivoCrm(s.get('r') ?? ''); // logo, firmas y sello para dibujar el PDF
  const ids = (s.get('ids') ?? '').split(',').map(Number).filter((x) => x > 0).slice(0, 200);
  const r: Record<string, () => Promise<unknown>> = {
    opciones: () => opcionesBandeja(q),
    lista: () => lista(f),
    stats: () => stats(s.get('periodo') ?? '6m'),
    detalle: () => detalle(Number(s.get('id')) || 0, u.origin),
    pacientes: () => buscarPacientes(s.get('q') ?? ''),
    exportar: async () => { const c = await clinicaDl(), filas = await filasExport(f); await log(q, 'exportar', `Exportación de ${filas.length} documento(s) médico-legal(es) (CSV/Excel)`, peticionDe(req)); return { filas, clinica: c.nombre, logo: c.logo, director: { nombre: c.director.nombre, cmd: c.director.cmd } }; },
    preparar: () => prepararFirma(q, s, u.origin),
    plantillas: () => listaPlantillas(q), plantilla: () => unaPlantilla(q, Number(s.get('id')) || 0),
    pdf: () => pdfDatos(Number(s.get('id')) || 0, u.origin),
    // doc-4b: el membrete real y los ajustes del PDF para el documento de ejemplo de Plantillas › Diseño de la hoja
    ejemplo: async () => { const [clinica, o] = [await clinicaDl(), await opcionesDl()]; return { clinica, cfg: cfgPdf(o) }; },
    pdfs: async () => Promise.all(ids.map((id) => pdfDatos(id, u.origin).catch(() => null))),
    ids: async () => ({ ids: (await filasExport(f)).filter((x) => x.estado !== 'pendiente').map((x) => x.id).slice(0, 500) }),
  };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

/** POST /api/medico-legales/:accion — escrituras; cada una revisa su permiso y queda en la bitácora. */
export const POST = conAuth<P>('puede_ver_documentos_legales', async (req, ctx, { accion }) => {
  const i = porAccion(esquemasMedicoLegales, accion, await leerObjeto(req, accion === 'correo' ? TOPE_PDF_DL : 8_000_000));
  const p = peticionDe(req), q: Quien = { uid: ctx.usuarioId, claims: ctx.claims }, origen = new URL(req.url).origin;
  const w: Record<string, () => Promise<unknown>> = {
    crear_pendiente: () => crearPendiente(q, i, p), firmar: () => guardarFirma(q, i, p), evento: () => registrarEvento(q, i),
    revocar: () => revocar(q, i, p), anular: () => anular(q, i, p), papelera: () => papelera(q, i, p), restaurar: () => restaurar(q, i, p),
    correo: () => enviarCorreo(q, i, p, origen),
    // ZIP de PDF (generar_zip): lo arma el navegador; aquí queda en la bitácora (auditoría H-05)
    zip_log: async () => { await log(q, 'generar_zip', `ZIP con ${Number(i.n) || 0} documento(s) médico-legal(es)`, p); return { ok: true }; },
    guardar_plantilla: () => guardarPlantilla(q, i, p), plantilla_orden: () => ordenPlantillas(q, i), plantilla_activa: () => activarPlantilla(q, i),
    eliminar_plantilla: () => eliminarPlantilla(q, i, p),
  };
  return json(await w[accion]!(), SIN_CACHE);
});
