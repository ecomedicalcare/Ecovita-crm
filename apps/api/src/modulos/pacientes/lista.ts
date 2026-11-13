import type { AlertasPaciente, ConteoChips, FilaPaciente, FiltrosPacientes, ListaPacientes } from '@ecovita/shared';
import { CHIPS_PACIENTES, ETIQUETAS_PACIENTE, POR_PAGINA_PACIENTES } from '@ecovita/shared';
import { COMPLETITUD, FROM, condChip, faltan, hayColumna, hayTabla, orden, sel, uno, where } from './filtros';

/**
 * Lista de pacientes = pmLista + pmAlertas + pmConteoChips: 10 por página, con su completitud, qué le falta, alertas
 * (saldo, estudios, certificado vigente, alergia grave), etiquetas y última visita; y el conteo de cada chip con los
 * demás filtros aplicados.
 */
interface Fila {
  id: number; codigo: string | null; nombre: string; apellido: string; sexo: string | null; cedula: string | null; pasaporte: string | null;
  fecha_nacimiento: string | Date | null; telefono: string | null; email: string | null; direccion: string | null; foto: string | null; created_at: Date | null;
  edad: number | null; hc_id: number | null; numero_expediente: string | null; seguro_medico: string | null; tipo_sangre: string | null;
  completitud: number; empresa_nombre: string | null; etiquetas: string | null; ultima_visita: Date | null;
}
const iso = (d: Date | null) => (d ? new Date(d).toISOString() : null);
export const etiquetasValidas = (csv: string | null) => [...new Set(String(csv ?? '').split(',').map((x) => x.trim()).filter((k) => k in ETIQUETAS_PACIENTE))];

export async function conteoChips(f: FiltrosPacientes): Promise<ConteoChips> {
  const w = await where(f, true);
  const n = async (extra: string) => Number((await uno<{ n: number }>(`SELECT COUNT(*) AS n ${FROM} ${w.sql}${extra}`, w.r))?.n ?? 0);
  const out = { todos: await n('') } as ConteoChips;
  for (const c of CHIPS_PACIENTES) out[c] = await n(` AND ${await condChip(c)}`);
  return out;
}

async function alertas(ids: number[]): Promise<Map<number, AlertasPaciente>> {
  const m = new Map(ids.map((i) => [i, { saldo: 0, estudios: 0, cert: false, alergia: 0 } as AlertasPaciente]));
  if (!ids.length) return m;
  const r = { ids };
  if (await hayTabla('facturas')) {
    for (const x of await sel<{ id: number; s: number }>("SELECT paciente_id AS id, SUM(saldo) AS s FROM facturas WHERE paciente_id IN (:ids) AND estado IN ('emitida','parcial') AND saldo > 0 GROUP BY paciente_id", r)) {
      m.get(Number(x.id))!.saldo = Number(x.s);
    }
  }
  if (await hayTabla('pacs_estudios')) {
    for (const x of await sel<{ id: number; c: number }>("SELECT paciente_id AS id, COUNT(*) AS c FROM pacs_estudios WHERE paciente_id IN (:ids) AND estado IN ('solicitado','en_proceso') AND deleted_at IS NULL GROUP BY paciente_id", r)) {
      m.get(Number(x.id))!.estudios = Number(x.c);
    }
  }
  if (await hayTabla('certificados_medicos')) {
    for (const x of await sel<{ id: number }>("SELECT DISTINCT paciente_id AS id FROM certificados_medicos WHERE paciente_id IN (:ids) AND estado = 'activo' AND (fecha_vencimiento IS NULL OR fecha_vencimiento >= CURDATE())", r)) {
      m.get(Number(x.id))!.cert = true;
    }
  }
  if (await hayTabla('hc_alergias')) {
    for (const x of await sel<{ id: number; c: number }>(
      "SELECT hc.paciente_id AS id, COUNT(*) AS c FROM hc_alergias a JOIN historia_clinica hc ON hc.id = a.historia_clinica_id WHERE hc.paciente_id IN (:ids) AND a.severidad IN ('severa','anafilaxia') GROUP BY hc.paciente_id", r,
    )) m.get(Number(x.id))!.alergia = Number(x.c);
  }
  return m;
}

export async function listarPacientes(f: FiltrosPacientes): Promise<ListaPacientes> {
  const w = await where(f);
  const total = Number((await uno<{ n: number }>(`SELECT COUNT(*) AS n ${FROM} ${w.sql}`, w.r))?.n ?? 0);
  const pages = Math.max(1, Math.ceil(total / POR_PAGINA_PACIENTES));
  const page = Math.min(f.page, pages);
  const off = (page - 1) * POR_PAGINA_PACIENTES;
  const extra = [
    (await hayTabla('empresas')) ? '(SELECT e.nombre FROM empresas e WHERE e.id = p.empresa_id) AS empresa_nombre' : 'NULL AS empresa_nombre',
    (await hayColumna('pacientes', 'etiquetas')) ? 'p.etiquetas' : 'NULL AS etiquetas',
    (await hayColumna('pacientes', 'foto')) ? 'p.foto' : 'NULL AS foto',
    (await hayTabla('citas')) && (await hayColumna('citas', 'paciente_id'))
      ? "(SELECT MAX(c.fecha) FROM citas c WHERE c.paciente_id = p.id AND c.fecha <= NOW() AND c.estado <> 'cancelada') AS ultima_visita" : 'NULL AS ultima_visita',
  ].join(', ');
  const filas = await sel<Fila>(
    `SELECT p.id, p.codigo, p.nombre, p.apellido, p.sexo, p.cedula, p.pasaporte, DATE_FORMAT(p.fecha_nacimiento, '%Y-%m-%d') AS fecha_nacimiento,
            p.telefono, p.email, p.direccion, p.created_at, TIMESTAMPDIFF(YEAR, p.fecha_nacimiento, CURDATE()) AS edad,
            hc.id AS hc_id, hc.numero_expediente, hc.seguro_medico, hc.tipo_sangre, ${COMPLETITUD} AS completitud, ${extra}
       ${FROM} ${w.sql} ORDER BY ${orden(f.orden)} LIMIT ${POR_PAGINA_PACIENTES} OFFSET ${off}`,
    w.r,
  );
  const al = await alertas(filas.map((x) => Number(x.id)));
  const pacientes = filas.map((r): FilaPaciente => {
    const conFecha = !!r.fecha_nacimiento && !String(r.fecha_nacimiento).startsWith('0000');
    const visita = r.ultima_visita ? new Date(r.ultima_visita) : null;
    return {
      id: Number(r.id), codigo: r.codigo, nombre: r.nombre, apellido: r.apellido, nombreCompleto: `${r.nombre} ${r.apellido}`.trim(),
      iniciales: `${r.nombre?.[0] ?? ''}${r.apellido?.[0] ?? ''}`.toUpperCase(), sexo: r.sexo, edad: conFecha && r.edad !== null ? Number(r.edad) : null,
      cedula: r.cedula, pasaporte: r.pasaporte, telefono: r.telefono, email: r.email, foto: r.foto, hcId: r.hc_id ? Number(r.hc_id) : null,
      expediente: r.numero_expediente, seguro: r.seguro_medico, tipoSangre: r.tipo_sangre, empresa: r.empresa_nombre, completitud: Number(r.completitud),
      faltan: faltan(r).map((x) => x.txt), alta: iso(r.created_at), nuevo: !!r.created_at && Date.now() - new Date(r.created_at).getTime() < 7 * 86400_000,
      alertas: al.get(Number(r.id))!, etiquetas: etiquetasValidas(r.etiquetas), ultimaVisita: iso(visita),
      diasVisita: visita ? Math.floor((Date.now() - visita.getTime()) / 86400_000) : null,
    };
  });
  return { pacientes, total, page, pages, desde: total ? off + 1 : 0, hasta: Math.min(total, off + POR_PAGINA_PACIENTES), conteo: await conteoChips(f) };
}
