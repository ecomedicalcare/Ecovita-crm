import { conAuth } from '@/lib/auth/guard';
import { leerObjeto } from '@/lib/cuerpo';
import { porAccion } from '@/lib/esquema';
import { HttpError, json } from '@/lib/http';
import { esquemasDocmed, TOPE_PDF } from '@/modulos/docmed/esquemas';
import { peticionDe } from '@/modulos/acceso/peticion';
import { leerYAnotar } from '@/modulos/acceso/vistas-clinicas';
import { exigir, log, puede } from '@/modulos/docmed/comun';
import { archivoCrm } from '@/modulos/docmed/archivo';
import { datosEnvio, enviar as enviarDoc } from '@/modulos/docmed/envio';
import { buscarMeds, buscarPacientes, documento, documentos, expediente, idsFiltro, opciones, pacientes } from '@/modulos/docmed/leer';
import { prellenar } from '@/modulos/docmed/recibo';
import { anular, editar, emitir, papelera, repetir, restaurar } from '@/modulos/docmed/escribir';
import { enPapelera, pulso } from '@/modulos/docmed/pulso';
import { datosPdf } from '@/modulos/docmed/pdf';
import { versiones } from '@/modulos/docmed/versiones';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/** GET /api/docmed/:accion — Recetas y Órdenes. */
export const GET = conAuth<P>('puede_ver_indicaciones', async (req, ctx, { accion }) => {
  const u = new URL(req.url), s = u.searchParams;
  const q = { uid: ctx.usuarioId, claims: ctx.claims };
  const id = Number(s.get('id')) || 0, pid = Number(s.get('pid')) || 0;
  if (accion === 'archivo') return archivoCrm(s.get('r') ?? '');
  const f = Object.fromEntries(['ambito', 'tipo', 'q', 'medico', 'desde', 'hasta', 'vig', 'pid', 'page'].map((k) => [k, s.get(k)]));
  const r: Record<string, () => Promise<unknown>> = {
    opciones: () => opciones(q),
    resumen: () => pulso(s.get('ambito') ?? ''),
    documentos: () => documentos(f),
    pacientes: () => pacientes(f),
    expediente: () => leerYAnotar(q.uid, 'documentos_ver', peticionDe(req), expediente(pid, s.get('ambito') ?? ''), () => pid),
    documento: () => leerYAnotar(q.uid, 'documento_ver', peticionDe(req), documento(id), () => id),
    versiones: () => leerYAnotar(q.uid, 'documento_ver', peticionDe(req), versiones(id), () => id),
    buscar_pacientes: async () => ({ rows: await buscarPacientes(s.get('q') ?? '') }),
    buscar_meds: async () => ({ rows: await buscarMeds(s.get('q') ?? '') }),
    papelera: async () => { exigir(puede(q, 'puede_ver_papelera_indicaciones') || puede(q, 'puede_restaurar_indicaciones'), 'No puedes ver la papelera.'); return { rows: await enPapelera(s.get('ambito') ?? '') }; },
    envio_datos: () => datosEnvio(Number(s.get('id')) || 0, u.origin),
    prellenar: () => prellenar(s),
    ids: async () => { exigir(puede(q, 'puede_imprimir_indicaciones'), 'No tienes permiso para descargar documentos.'); return idsFiltro(f); },
    pdf: async () => { exigir(puede(q, 'puede_imprimir_indicaciones'), 'No tienes permiso para imprimir documentos.'); return datosPdf(Number(s.get('id')) || 0, s.get('contar') !== '0'); },
  };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

/** POST /api/docmed/:accion — escrituras (cada una revisa su permiso y queda en la bitácora). */
export const POST = conAuth<P>('puede_ver_indicaciones', async (req, ctx, { accion }) => {
  const i = porAccion(esquemasDocmed, accion, await leerObjeto(req, accion === 'enviar' ? TOPE_PDF + 10_000 : 5_000_000));
  const q = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req);
  const w: Record<string, () => Promise<unknown>> = {
    emitir: () => emitir(q, i, p), editar: () => editar(q, i, p), repetir: () => repetir(q, i, p), anular: () => anular(q, i, p),
    papelera: () => papelera(q, i, p), restaurar: () => restaurar(q, i, p), enviar: () => enviarDoc(q, i, p, new URL(req.url).origin),
    // ZIP de PDF: lo arma el navegador; aquí queda en la bitácora
    zip: async () => { exigir(puede(q, 'puede_imprimir_indicaciones'), 'No tienes permiso para descargar documentos.'); await log(q, 'exportar_zip', `ZIP con ${Number(i.n) || 0} documento(s)`, p); return { ok: true }; },
  };
  return json(await w[accion]!(), SIN_CACHE);
});
