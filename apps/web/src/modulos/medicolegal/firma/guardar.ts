import type { PrepFirmaDl } from '@ecovita/shared';
import { confirmar } from '@/kit';
import { urlArchivo } from '@/lib/archivos';
import { enviar } from '../api';
import { verPdf } from '../pdf/archivo';
import type { EstadoFirma } from './estado';
import { listo } from './sello';

/** DlfGuardar (documentos_legales_firma.js): envío a «firmar» desde el panel (con sus avisos y la tarjeta «Firmado y sellado») o desde el modo paciente. */
export interface ResFirma { doc_id: number; codigo: string; hash: string; huella: string; msg: string }
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const aviso = (title: string, text: string, foco?: string) =>
  void confirmar({ icon: 'warning', title, text, showCancelButton: false, confirmButtonColor: '#4f46e5' }).then(() => foco && document.getElementById(foco)?.focus());

export function enviarFirma(d: PrepFirmaDl, e: EstadoFirma, extra: Record<string, unknown>) {
  const t = e.tes, conTes = !!t.nombre.trim() && !!t.firma;
  return enviar<ResFirma>('firmar', {
    doc_id: d.modo === 'pendiente' ? d.doc!.id : '', patient_id: d.paciente.id, template_id: d.plantilla.id, eval_id: d.evaluacion_id ?? '', medico_id: e.medicoId,
    procedimiento: d.procedimiento, testigo_nombre: conTes ? t.nombre.trim() : '', testigo_cedula: conTes ? t.ced.trim() : '', firma_testigo: conTes ? t.firma : '', ...extra,
  });
}

export async function desdePanel(d: PrepFirmaDl, e: EstadoFirma, ir: (id: number) => void) {
  const nombre = e.nombre.trim(), rep = { nombre: e.rep.nombre.trim(), par: e.rep.par.trim(), ced: e.rep.ced.trim() }, t = e.tes;
  if (!nombre) return aviso('Falta el nombre', 'Confirme el nombre del paciente.', 'nombrePacienteFirma');
  if (e.esRep && (!rep.nombre || !rep.par)) return aviso('Datos del representante', 'Escriba el nombre del representante y su parentesco o condición.', !rep.nombre ? 'dlfRepNombre' : 'dlfRepPar');
  if (e.esRep && d.opc.rep_cedula_req && !rep.ced) return aviso('Cédula del representante', 'Escriba la cédula del representante.', 'dlfRepCed');
  if (d.opc.medico_req && !e.medicoId) return aviso('Falta el médico', 'Elija el médico que realiza el procedimiento.', 'medicoSelect');
  const total = d.plantilla.puntos.length;
  if (total && e.puntos.length < total) {
    const fs = document.getElementById('dlfPuntos');
    if (fs) { fs.classList.remove('is-falta'); void fs.offsetWidth; fs.classList.add('is-falta'); fs.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    return aviso('Faltan puntos por confirmar', `Confirme con el paciente los ${total} puntos (${e.puntos.length} marcados).`);
  }
  if (!e.firmaPac) return aviso('Firma requerida', 'Use «Abrir pad de firma» para registrar la firma.');
  if (t.nombre.trim() && !t.firma) return aviso('Falta la firma del testigo', 'Registre la firma del testigo o borre su nombre.', 'dlfTesBtn');
  if (d.opc.testigo === 'obligatorio' && !t.nombre.trim()) return aviso('Falta el testigo', 'Este documento lleva la firma de un testigo: escriba su nombre y que firme.', 'dlfTesNombre');
  const quien = e.esRep ? `<strong>${esc(rep.nombre)}</strong> (${esc(rep.par)}), en representación de <strong>${esc(nombre)}</strong>,` : `El paciente <strong>${esc(nombre)}</strong>`;
  const ok = await confirmar({ icon: 'question', title: '¿Confirmar y firmar?', confirmButtonText: 'Firmar y guardar', confirmButtonColor: '#059669', cancelButtonText: 'Revisar',
    html: `${quien} confirma haber leído y acepta el documento.<br><br><b>El texto quedará congelado y sellado con su huella.</b>${t.nombre.trim() ? `<br><small>Con testigo: ${esc(t.nombre.trim())}</small>` : ''}${!e.medicoId ? '<br><br><small style="color:#b45309">No se eligió el médico que realiza el procedimiento: su firma quedará en blanco.</small>' : ''}` });
  if (!ok.isConfirmed) return;
  try {
    const r = await enviarFirma(d, e, { modo_firma: 'pad', lectura_seg: '', firma_paciente: e.firmaPac, nombre_paciente_firmado: nombre, puntos_confirmados: JSON.stringify(e.puntos),
      firmante_tipo: e.tipo, firmante_nombre: e.esRep ? rep.nombre : '', firmante_parentesco: e.esRep ? rep.par : '', firmante_cedula: e.esRep ? rep.ced : '' });
    const firmas = [e.esRep ? 'Representante' : 'Paciente', ...(t.nombre.trim() ? ['Testigo'] : []), e.medicoId ? 'Médico' : 'Dirección'];
    await listo({ codigo: r.codigo, huella: r.hash || r.huella, sello: d.clinica.sello.mostrar && d.clinica.sello.ruta ? urlArchivo(d.clinica.sello.ruta) ?? '' : '', clinica: d.clinica.nombre, firmas,
      sub: `${e.esRep ? `${esc(rep.nombre)} firmó en representación de <b>${esc(nombre)}</b>` : `<b>${esc(nombre)}</b> firmó`}. El texto quedó congelado y sellado con su huella.`,
      pdf: () => void verPdf(r.doc_id) });
    ir(r.doc_id);
  } catch (x) { void confirmar({ icon: 'error', title: 'No se guardó', text: (x as Error).message, showCancelButton: false, confirmButtonColor: '#dc2626' }); }
}
