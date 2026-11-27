import type { DatosRep, ExcelRep, PermisosRep } from '@ecovita/shared';
import { uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { exigir, puede, type Quien } from '../agenda/comun';
import { pdfCtx } from '../evaluaciones/pdf';
import { registrarLog } from '../perfil/registro';
import { bloqueCitas } from './citas';
import { bloqueFinanzas } from './finanzas';
import { bloqueMedicos, bloquePacientes } from './pacientes';
import { clavesSerie, rangoRep } from './rango';

/**
 * rep-1 · Reportes (rpDatos de includes/reportes-datos.php): una sola función arma todos los números; la usan la pantalla
 * y el Excel, así nunca dan cifras distintas. Cada bloque se calcula solo con su permiso (como el CRM): Citas con «Ver citas»,
 * Pacientes con «Ver pacientes», Médicos con «Ver médicos» o «Ver citas», Finanzas con «Ver contabilidad».
 * No devuelve datos personales de pacientes: solo conteos y distribuciones.
 */
export const permisosRep = (q: Quien): PermisosRep => ({
  citas: puede(q, 'puede_ver_citas'), pacientes: puede(q, 'puede_ver_pacientes'), medicos: puede(q, 'puede_ver_medicos') || puede(q, 'puede_ver_citas'),
  finanzas: puede(q, 'puede_ver_contabilidad'), pdf: puede(q, 'puede_exportar_pdf'), excel: puede(q, 'puede_exportar_excel'),
});

export async function datosRep(q: Quien, g: URLSearchParams): Promise<DatosRep> {
  const P = permisosRep(q), R = rangoRep(g.get('rango'), g.get('desde'), g.get('hasta')), keys = clavesSerie(R.desde, R.hasta_calc, R.agrupar);
  const d: DatosRep = { generado: new Date().toISOString(), rango: R, keys, permisos: P, kpis: {}, insights: [], citas: null, pacientes: null, medicos: null, finanzas: null };
  if (P.citas) d.citas = await bloqueCitas(R, keys, d.kpis, d.insights);
  if (P.pacientes) d.pacientes = await bloquePacientes(R, keys, d.kpis, d.insights, P.citas);
  if (P.medicos) d.medicos = await bloqueMedicos(R, P.finanzas);
  if (P.finanzas) d.finanzas = await bloqueFinanzas(R, keys, d.kpis, d.insights);
  return d;
}

/** Excel (reportes-export.php): los mismos datos y el membrete del centro; queda en la bitácora quién exportó y qué período. */
export async function excelRep(q: Quien, g: URLSearchParams, p: Peticion): Promise<ExcelRep> {
  exigir(puede(q, 'puede_exportar_excel'), 'No tienes permiso para exportar a Excel.');
  const datos = await datosRep(q, g), c = (await pdfCtx(q, 0, 0)).centro as { nombre?: string; logo?: string | null };
  await registrarLog(q.uid, 'exportar_excel', 'reportes', `Exportó Reportes a Excel · ${datos.rango.etiqueta} (${datos.rango.desde} a ${datos.rango.hasta})`, p);
  const usuario = (await uno<{ n: string }>(`SELECT coalesce(nullif(nombre, ''), usuario) AS n FROM seguridad.usuarios WHERE id = :id`, { id: q.uid }))?.n ?? '';
  return { datos, centro: { nombre: c.nombre ?? 'Ecomedicc', logo: c.logo ?? null }, usuario };
}

/** PDF: se imprime desde la pantalla (como el CRM); aquí solo queda en la bitácora. */
export async function pdfRep(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(puede(q, 'puede_exportar_pdf'), 'No tienes permiso para exportar a PDF.');
  await registrarLog(q.uid, 'exportar_pdf', 'reportes', `Exportó Reportes a PDF · ${String(i.etiqueta ?? '').slice(0, 80)}`, p);
  return { ok: true as const };
}
