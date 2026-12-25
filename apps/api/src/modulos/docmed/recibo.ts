import type { PrellenarDocs, ReciboDoc } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';
import { EDAD } from './comun';
import { imCfg } from './envio';
import { fmtCedula } from './util';
import { imgPara } from './archivo';

const b = async (k: string) => (await imCfg(k)) === '1';
/** Datos del centro que lleva el recibo (y el ticket de acceso de qr-2a). */
export async function centroRecibo(): Promise<ReciboDoc['centro']> {
  return { nombre: await cfgTexto('clinic_name', 'Ecognia'), especialidad: await cfgTexto('clinic_specialty', ''), rnc: await cfgTexto('clinic_rnc', ''),
    direccion: await cfgTexto('clinic_address', ''), telefono: await cfgTexto('clinic_phone', ''), logo: (await imgPara(await cfgTexto('clinic_logo_path', ''))).trim(), sello: (await imgPara(await cfgTexto('clinic_sello_path', ''))).trim() };
}
/** Lo que se eligió en Plantillas › Ticket de acceso (papel, título, datos, mensaje y pie). */
export async function cfgRecibo(): Promise<ReciboDoc['cfg']> {
  return { papel: ((await imCfg('im_recibo_papel')) === '58' ? 58 : 80) as 58 | 80, titulo: await imCfg('im_recibo_titulo'), cedula: await b('im_recibo_cedula'), edad: await b('im_recibo_edad'),
    medico: await b('im_recibo_medico'), docs: await b('im_recibo_docs'), sello: await b('im_recibo_sello'), mensaje: await imCfg('im_recibo_mensaje'), pie: await imCfg('im_recibo_pie') };
}

/**
 * Lo que abre un enlace de indicaciones.php: ?pid (paciente puesto), ?med=ID («Recetar» desde el Vademécum),
 * ?hc_consulta=ID (diagnóstico + medicamentos de esa consulta) y ?hc=HC (receta con la medicación activa).
 */
export async function prellenar(s: URLSearchParams): Promise<PrellenarDocs> {
  const pid = Number(s.get('pid')) || 0, med = Number(s.get('med')) || 0, cons = Number(s.get('hc_consulta')) || 0, hc = Number(s.get('hc')) || 0;
  const out: PrellenarDocs = { paciente: null, dx: null, meds: [] };
  if (pid) {
    const p = await uno<Record<string, unknown>>(`SELECT id::int, nombre, apellido, cedula, ${EDAD('fecha_nacimiento')} AS edad FROM clinico.pacientes WHERE id = :id AND activo AND deleted_at IS NULL`, { id: pid });
    if (p) out.paciente = { id: Number(p.id), nombre: `${p.nombre ?? ''} ${p.apellido ?? ''}`.trim(), cedula: fmtCedula(p.cedula), edad: p.edad == null ? null : Number(p.edad) };
  }
  const VAD = `id::int, nombre_comercial, principio_activo, concentracion, forma_farmaceutica, categoria, dosis_usual, coalesce(es_controlado, false) AS es_controlado, via_usual, frecuencia_usual, duracion_usual`;
  if (med) out.meds = (await sel<Record<string, unknown>>(`SELECT ${VAD} FROM documentos.medicamentos WHERE id = :id AND coalesce(activo, true) AND deleted_at IS NULL`, { id: med })) as unknown as PrellenarDocs['meds'];
  // con-4: los de una consulta en curso, para saber cuáles son controlados
  const vad = (s.get('vad') ?? '').split(',').map(Number).filter((x) => x > 0).slice(0, 30);
  if (vad.length) out.meds = (await sel<Record<string, unknown>>(`SELECT ${VAD} FROM documentos.medicamentos WHERE id IN (:vad) AND deleted_at IS NULL`, { vad })) as unknown as PrellenarDocs['meds'];
  let trat: Record<string, unknown>[] = [];
  if (cons) {
    const c = await uno<Record<string, unknown>>(`SELECT c.diagnostico_cie10, c.diagnostico_nombre, hc.paciente_id::int FROM clinico.hc_consultas c
      JOIN clinico.historias_clinicas hc ON hc.id = c.historia_clinica_id WHERE c.id = :id AND c.deleted_at IS NULL`, { id: cons });
    if (c && (!pid || Number(c.paciente_id) === pid)) {
      out.dx = [c.diagnostico_cie10, c.diagnostico_nombre].filter(Boolean).join(' · ') || null;
      trat = await sel(`SELECT medicamento, principio_activo, dosis, via, frecuencia, duracion, coalesce((SELECT v.es_controlado FROM documentos.medicamentos v WHERE v.id = t.medicamento_id), false) AS controlado FROM clinico.hc_tratamientos t WHERE t.consulta_id = :id AND t.deleted_at IS NULL ORDER BY t.id`, { id: cons });
    }
  } else if (hc) {
    trat = await sel(`SELECT t.medicamento, t.principio_activo, t.dosis, t.via, t.frecuencia, t.duracion, coalesce((SELECT v.es_controlado FROM documentos.medicamentos v WHERE v.id = t.medicamento_id), false) AS controlado FROM clinico.hc_tratamientos t
      JOIN clinico.historias_clinicas h ON h.id = t.historia_clinica_id WHERE t.historia_clinica_id = :hc AND t.deleted_at IS NULL AND coalesce(t.activo, true)
      ${pid ? 'AND h.paciente_id = :pid' : ''} ORDER BY t.fecha_inicio DESC NULLS LAST, t.id DESC`, { hc, pid });
  }
  if (trat.length) out.meds = trat.map((t) => ({ id: 0, nombre_comercial: String(t.medicamento ?? ''), principio_activo: (t.principio_activo as string) ?? null,
    concentracion: null, forma_farmaceutica: null, categoria: null, dosis_usual: (t.dosis as string) ?? null, es_controlado: t.controlado === true, via_usual: (t.via as string) ?? null,
    frecuencia_usual: (t.frecuencia as string) ?? null, duracion_usual: (t.duracion as string) ?? null }));
  return out;
}
