import { conAuth } from '@/lib/auth/guard';
import { estadoDiseno, ponerDiseno } from '@/modulos/certificados/diseno';
import { HttpError, json } from '@/lib/http';
import { leerObjeto } from '@/lib/cuerpo';
import { porAccion } from '@/lib/esquema';
import { esquemasCertificados, topeCertificados } from '@/modulos/certificados/esquemas';
import { peticionDe } from '@/modulos/acceso/peticion';
import { archivoCrm } from '@/modulos/docmed/archivo';
import { log, type Quien } from '@/modulos/certificados/comun';
import { detalle, fila, pdfDatos } from '@/modulos/certificados/detalle';
import { enviar } from '@/modulos/certificados/envio';
import * as apostilla from '@/modulos/certificados/apostilla';
import { anular, cambiarIdioma, crear, editar, firmaSelloPdf, papelera, restaurar } from '@/modulos/certificados/escribir';
import { emitir } from '@/modulos/certificados/emision';
import { borrarIdioma, crearIdioma, guardarIdioma, listarIdiomas } from '@/modulos/certificados/idiomas';
import { estadisticas, exportarCsv, guardarPlantilla, idsZip, plantillas, traducir } from '@/modulos/certificados/extra';
import { buscarMedicos, lista, opciones, pacientes, pulso } from '@/modulos/certificados/leer';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };
const FILTROS = ['q', 'tipo', 'estado', 'fecha', 'medico', 'empresa', 'paciente', 'desde', 'hasta', 'page', 'apostilla'];

/** GET /api/certificados/:accion — lecturas (puede_ver_certificados). */
export const GET = conAuth<P>('puede_ver_certificados', async (req, ctx, { accion }) => {
  const s = new URL(req.url).searchParams, q: Quien = { uid: ctx.usuarioId, claims: ctx.claims };
  const f = Object.fromEntries(FILTROS.map((k) => [k, s.get(k)]));
  const id = Number(s.get('id')) || 0;
  if (accion === 'archivo') return archivoCrm(s.get('r') ?? ''); // logo, firma y sellos para dibujar el PDF
  // El documento apostillado sale tal cual (no JSON), con sesión, permiso y bitácora; nunca por URL pública
  if (accion === 'apostilla') return apostilla.ver(q, id, s.get('descargar') === '1', peticionDe(req));
  if (accion === 'csv') {
    const texto = await exportarCsv(f);
    await log(q, 'exportar_csv', `Exportación CSV de ${Math.max(0, texto.split('\n').filter(Boolean).length - 1)} certificado(s)`, peticionDe(req));
    return new Response(texto, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store, private',
      'Content-Disposition': `attachment; filename="certificados_${new Date().toISOString().slice(0, 10)}.csv"` } });
  }
  const r: Record<string, () => Promise<unknown>> = {
    opciones: () => opciones(q),
    pulso: () => pulso(),
    lista: () => lista(f),
    detalle: () => detalle(id),
    pdf: async () => pdfDatos(await fila(id), q),
    pdfs: async () => Promise.all((s.get('ids') ?? '').split(',').map(Number).filter((x) => x > 0).slice(0, 200).map(async (x) => pdfDatos(await fila(x), q))),
    buscar_medicos: async () => ({ medicos: await buscarMedicos(q, s.get('q') ?? '') }),
    pacientes: () => pacientes(s.get('q') ?? '', Number(s.get('pid')) || 0),
    ids_zip: async () => ({ ids: (await idsZip(s.get('estado') ?? '', s.get('ids') ?? '')).map((x) => x.id) }),
    estadisticas: () => estadisticas(s.get('desde') ?? '', s.get('hasta') ?? ''),
    plantillas: async () => ({ rows: await plantillas(), idiomas: await listarIdiomas(true) }),
    correo_plantilla: async () => ({ plantilla: await apostilla.plantillaCorreo() }),
    diseno: () => estadoDiseno(q, s.get('idioma') ?? 'es'),
  };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

/** POST /api/certificados/:accion — escrituras; cada una revisa su permiso y queda en la bitácora. */
export const POST = conAuth<P>('puede_ver_certificados', async (req, ctx, { accion }) => {
  const p = peticionDe(req), q: Quien = { uid: ctx.usuarioId, claims: ctx.claims };
  if (accion === 'subir_apostilla') { // multipart: id y el archivo (PDF o imagen, máx. 15 MB)
    const fd = await req.formData().catch(() => null), a = fd?.get('archivo');
    if (!fd || !(a instanceof File)) throw new HttpError(400, 'Falta el archivo.', 'archivo');
    return json(await apostilla.subir(q, Number(fd.get('id')) || 0, a, p), SIN_CACHE);
  }
  const i = porAccion(esquemasCertificados, accion, await leerObjeto(req, topeCertificados(accion))); // N3-03
  const w: Record<string, () => Promise<unknown>> = {
    crear: () => crear(q, i, p), emitir: () => emitir(q, i, p), editar: () => editar(q, i, p), anular: () => anular(q, i, p), papelera: () => papelera(q, i, p),
    restaurar: () => restaurar(q, i, p), idioma: () => cambiarIdioma(q, i, p), enviar: () => enviar(q, i, p, new URL(req.url).origin),
    plantilla: () => guardarPlantilla(q, i, p), traducir: () => traducir(q, i), firma_sello: () => firmaSelloPdf(q, i, p),
    idioma_crear: () => crearIdioma(q, i, p), idioma_guardar: () => guardarIdioma(q, i, p), idioma_borrar: () => borrarIdioma(q, i, p),
    correo_plantilla: () => apostilla.guardarPlantillaCorreo(q, i, p), quitar_apostilla: () => apostilla.quitar(q, Number(i.cert_id) || 0, p),
    enviar_apostilla: () => apostilla.enviar(q, i, p, new URL(req.url).origin), diseno: () => ponerDiseno(q, i, p),
    zip_log: async () => { await log(q, 'descarga_masiva_zip', `ZIP con ${Number(i.n) || 0} certificado(s)`, p); return { ok: true }; },
  };
  if (!w[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await w[accion](), SIN_CACHE);
});
