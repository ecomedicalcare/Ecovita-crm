import type { ValidarNota } from '@ecovita/shared';
import { uno } from '@/lib/pg';
import { mascaraDoc, mascaraNombre } from '@/lib/validacion';
import { centroVal } from '../certificados/validar';
import { exigirEntregaPublica } from '../clinico/barrera';
import { err, s } from './comun';

/**
 * fcu-6 (R8): validación pública del QR de la nota de evolución, con el mismo motor que los demás documentos clínicos
 * (qr-1). Solo confirma el documento: firmada, anulada o sin firmar, su código y fechas, el paciente enmascarado y el
 * médico. Nunca el SOAP, los signos ni el PDF. La nota firmada con la entrega retenida (fin-13d) no se confirma.
 */
type Fila = Record<string, unknown>;
const dmy = (f: string) => f.slice(0, 10).split('-').reverse().join('/');

export async function validarNota(token: string): Promise<ValidarNota> {
  if (!/^[a-f0-9]{32}$/.test(token)) throw err('El código de verificación no es válido.', 400, 'token');
  const r = await uno<Fila>(`SELECT n.codigo, n.estado, n.fecha_nota::text AS f, to_char(n.firmado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS firmado,
      coalesce(e.orden_id, (SELECT hc.orden_id FROM clinico.hc_consultas hc WHERE hc.id = n.consulta_id))::int AS orden,
      p.nombre AS pn, coalesce(p.apellido, '') AS pa, coalesce(p.cedula, '') AS pc, coalesce(p.pasaporte, '') AS pp,
      trim(coalesce(m.nombre, '') || ' ' || coalesce(m.apellido, '')) AS mn, coalesce(m.sexo, 'M') AS ms, coalesce(es.nombre, '') AS mesp, coalesce(m.exequatur, '') AS mexe
    FROM clinico.notas_evolucion n JOIN clinico.pacientes p ON p.id = n.paciente_id LEFT JOIN clinico.evaluaciones e ON e.id = n.evaluacion_id
    LEFT JOIN clinico.medicos m ON m.id = n.medico_firma_id LEFT JOIN clinico.especialidades es ON es.id = m.especialidad_id
    WHERE n.qr_token = :t AND n.deleted_at IS NULL`, { t: token });
  if (!r) throw err('No se encontró ninguna nota de evolución con este código de verificación.', 404, 'no_encontrado');
  const estado: ValidarNota['estado'] = r.estado === 'anulado' ? 'anulada' : r.estado === 'finalizado' ? 'firmada' : 'sin_firmar';
  if (estado === 'firmada') await exigirEntregaPublica(Number(r.orden) || null, false);
  const c = await centroVal(), f = s(r.firmado);
  return {
    estado, codigo: s(r.codigo), fecha: r.f ? dmy(s(r.f)) : '', firmado: f ? `${dmy(f)} ${f.slice(11)}` : null,
    paciente: { nombre: mascaraNombre(`${s(r.pn)} ${s(r.pa)}`), doc_label: r.pc ? 'Cédula' : r.pp ? 'Pasaporte' : 'Documento', doc: mascaraDoc(s(r.pc) || s(r.pp)) },
    medico: { nombre: r.mn ? `${r.ms === 'F' ? 'Dra.' : 'Dr.'} ${s(r.mn)}` : '—', especialidad: s(r.mesp) || '—', exequatur: s(r.mexe) || '—' },
    centro: { nombre: c.nombre, logo: c.logo, rnc: c.rnc, telefono: c.telefono, whatsapp: c.whatsapp, direccion: c.direccion },
  };
}
