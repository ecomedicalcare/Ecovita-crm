import type { MedicoFirmaDl, PrepFirmaDl } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { err, exigir, puede, s, type Quien, type R } from './comun';
import { detalle, puntosPlantilla } from './leer';
import { clinicaDl, opcionesDl } from './opciones';
import { sanear } from './plantillas';
import { construirSnapshot, marcarTitulosNumerados, medicoInfo } from './snapshot';

/**
 * Lo que necesita la pantalla de ver y firmar (consentimiento_informado.php): documento existente (?doc) o nuevo
 * (?paciente&plantilla&proc&medico&eval), el texto (congelado o la plantilla con los datos), las reglas de
 * Configuraciones › Documentos legales, la clínica, el director y el sello. Ver pide «ver»; firmar pide «crear».
 */
const ahoraLocal = () => new Date().toLocaleString('sv-SE', { timeZone: 'America/Santo_Domingo' }).slice(0, 19);

async function medicos(): Promise<MedicoFirmaDl[]> {
  const r = await sel<R>(`SELECT m.id::int, trim(coalesce(m.nombre,'') || ' ' || coalesce(m.apellido,'')) AS nombre, coalesce(nullif(m.cmd,''), m.exequatur, '') AS cmd,
      m.firma, coalesce(e.nombre,'') AS esp, coalesce(m.sexo,'') AS sexo FROM clinico.medicos m LEFT JOIN clinico.especialidades e ON e.id = m.especialidad_id
      WHERE coalesce(m.activo,true) AND m.deleted_at IS NULL ORDER BY m.nombre, m.apellido`);
  return r.map((m) => ({ id: Number(m.id), nombre: s(m.nombre), cmd: s(m.cmd), especialidad: s(m.esp), sexo: s(m.sexo), firma: (m.firma as string) || null }));
}

export async function prepararFirma(q: Quien, p: URLSearchParams, origen: string): Promise<PrepFirmaDl> {
  const docId = Number(p.get('doc')) || 0;
  let evalId = Number(p.get('eval')) || null;
  const doc = docId ? await detalle(docId, origen) : null;
  const modo: PrepFirmaDl['modo'] = !doc ? 'nuevo' : doc.estado === 'pendiente' ? 'pendiente' : 'ver';
  exigir(puede(q, modo === 'ver' ? 'puede_ver_documentos_legales' : 'puede_crear_documentos_legales'));
  if (!doc && evalId) { // desde una evaluación: si ya tiene documento, se abre ese
    const ex = await uno<R>(`SELECT id::int FROM documentos.medico_legales WHERE evaluacion_id = :e AND deleted_at IS NULL ORDER BY id DESC LIMIT 1`, { e: evalId });
    if (ex) throw err(`#${ex.id}`, 409, 'ya_existe');
  }
  const pacId = doc ? doc.pac_id : evalId ? Number((await uno<R>(`SELECT paciente_id FROM clinico.evaluaciones WHERE id = :e`, { e: evalId }))?.paciente_id) || Number(p.get('paciente')) || 0 : Number(p.get('paciente')) || 0;
  const pac = await uno<R>(`SELECT id::int, nombre, coalesce(apellido,'') AS apellido, coalesce(nullif(cedula,''), pasaporte, '') AS ced, cedula, pasaporte, fecha_nacimiento::text AS fnac, coalesce(sexo,'') AS sexo
    FROM clinico.pacientes WHERE id = :id AND deleted_at IS NULL ${doc ? '' : 'AND activo'}`, { id: pacId });
  if (!pac) throw err('Paciente no encontrado.', 404, 'no_encontrado');
  const tplId = doc ? doc.template_id : Number(p.get('plantilla')) || 0;
  const tpl = await uno<R>(`SELECT id::int, nombre, coalesce(descripcion,'') AS descripcion, contenido_html, puntos_confirmar, coalesce(requiere_lectura,false) AS rl
    FROM documentos.medico_legal_plantillas WHERE id = :id ${doc ? '' : 'AND coalesce(activo,true) AND deleted_at IS NULL'}`, { id: tplId });
  if (!tpl) throw err('Plantilla no encontrada o inactiva. Revisa Documentos legales › Plantillas.', 404, 'no_encontrado');
  let proc = doc?.procedimiento ?? '';
  if (!doc && Number(p.get('proc'))) proc = s((await uno<R>(`SELECT nombre FROM finanzas.items WHERE id = :id AND tipo_item = 'servicio' AND coalesce(activo,true) AND deleted_at IS NULL`, { id: Number(p.get('proc')) }))?.nombre);
  if (doc?.evaluacion_id) evalId = doc.evaluacion_id;
  let medId = doc?.medico_id || Number(p.get('medico')) || 0;
  if (!medId && evalId) medId = Number((await uno<R>(`SELECT medico_firma_id FROM clinico.evaluaciones WHERE id = :e`, { e: evalId }))?.medico_firma_id) || 0;
  const [o, cl, med] = [await opcionesDl(), await clinicaDl(), await medicoInfo(medId || null)];
  const fecha = modo === 'ver' && doc?.fecha_firma ? doc.fecha_firma : ahoraLocal();
  let edad: number | null = null;
  if (pac.fnac) { const [a, m, d] = s(pac.fnac).slice(0, 10).split('-').map(Number), [fa, fm, fd] = fecha.slice(0, 10).split('-').map(Number); edad = fa! - a! - (fm! < m! || (fm === m && fd! < d!) ? 1 : 0); }
  const snap = doc ? s((await uno<R>(`SELECT contenido_snapshot FROM documentos.medico_legales WHERE id = :id`, { id: doc.id }))?.contenido_snapshot) : '';
  const contenido = marcarTitulosNumerados(snap.trim() ? snap : await construirSnapshot({ ...pac, contenido_html: tpl.contenido_html, fecha, procedimiento: proc, medico_id: medId || null }));
  const esMenor = edad !== null && edad < o.dl_mayoria_edad;
  return {
    // Se sanea también al mostrar (auditoría R-03: plantillas copiadas del CRM); lo guardado y su huella no cambian
    modo, doc, contenido: sanear(contenido), procedimiento: proc, ahora: fecha, evaluacion_id: evalId,
    paciente: { id: Number(pac.id), nombre: `${s(pac.nombre)} ${s(pac.apellido)}`.trim(), pila: s(pac.nombre).trim().split(/\s+/)[0] ?? '', cedula: s(pac.ced).trim(), edad, sexo: s(pac.sexo), fnac: (pac.fnac as string) ?? null },
    plantilla: { id: Number(tpl.id), nombre: s(tpl.nombre), descripcion: s(tpl.descripcion), puntos: puntosPlantilla(tpl.puntos_confirmar), lectura: !!tpl.rl },
    medico: med, medicos: modo === 'ver' ? [] : await medicos(), clinica: cl, es_menor: esMenor, rep_def: modo !== 'ver' && esMenor && !!o.dl_rep_menor,
    opc: { mayoria: o.dl_mayoria_edad, rep_cedula_req: !!o.dl_rep_cedula_req, testigo: o.dl_testigo as PrepFirmaDl['opc']['testigo'], medico_req: !!o.dl_medico_req,
      color: o.dl_pdf_color, pie: o.dl_pdf_pie, k_bienvenida: o.dl_k_bienvenida, k_despedida: o.dl_k_despedida, k_voz: !!o.dl_k_voz, k_letra: o.dl_k_letra,
      k_lectura_min: o.dl_k_lectura_min, k_salida_seg: o.dl_k_salida_seg },
  };
}
