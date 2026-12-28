import type { AlertasPaciente, ConteoChips, FilaPaciente, FiltrosPacientes, ListaPacientes } from '@ecovita/shared';
import { CHIPS_PACIENTES, ETIQUETAS_PACIENTE, POR_PAGINA_PACIENTES } from '@ecovita/shared';
import { cacheCorta } from '../../lib/cacheCorta';
import { COMPLETITUD, FROM, condChip, faltan, orden, sel, uno, where } from './filtros';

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

/**
 * LAT-004 (cap-2): el conteo de todos los chips en UNA consulta con `count(*) FILTER` (antes eran 9 en serie: 302–438 ms
 * con 60.000 pacientes, 99 ms así). Mismo WHERE que la lista sin el chip, así cada chip se cuenta con los demás filtros.
 */
export function conteoChips(f: FiltrosPacientes): Promise<ConteoChips> {
  // Sin recontar al pasar de página ni al cambiar el orden: 15 s en la memoria del servidor (lib/cacheCorta.ts)
  const { page: _p, orden: _o, chip: _c, ...filtros } = f;
  return cacheCorta(`pacientes:conteo:${JSON.stringify(filtros)}`, 15_000, () => contar(f));
}

async function contar(f: FiltrosPacientes): Promise<ConteoChips> {
  const w = await where(f, true);
  const cols = CHIPS_PACIENTES.map((c) => `count(*) FILTER (WHERE ${condChip(c) || 'true'}) AS ${c}`).join(', ');
  const fila = await uno<Record<string, number>>(`SELECT count(*) AS todos, ${cols} ${FROM} ${w.sql}`, w.r);
  const out = { todos: Number(fila?.todos ?? 0) } as ConteoChips;
  for (const c of CHIPS_PACIENTES) out[c] = Number(fila?.[c] ?? 0);
  return out;
}

/** Alertas de la página (10 pacientes) en una sola consulta (antes cuatro en serie). */
async function alertas(ids: number[]): Promise<Map<number, AlertasPaciente>> {
  const m = new Map(ids.map((i) => [i, { saldo: 0, estudios: 0, cert: false, alergia: 0 } as AlertasPaciente]));
  if (!ids.length) return m;
  const filas = await sel<{ id: number; saldo: number | null; estudios: number; cert: boolean; alergia: number }>(
    `SELECT i.id,
            (SELECT sum(total - acreditado - pagado) FROM ventas.documentos WHERE paciente_id = i.id AND tipo = 'factura' AND estado IN ('emitida','parcial') AND total > pagado AND deleted_at IS NULL) AS saldo,
            (SELECT count(*) FROM pacs.estudios WHERE paciente_id = i.id AND estado IN ('solicitado','en_proceso') AND deleted_at IS NULL) AS estudios,
            EXISTS (SELECT 1 FROM documentos.certificados WHERE paciente_id = i.id AND estado = 'activo' AND deleted_at IS NULL AND (fecha_vencimiento IS NULL OR fecha_vencimiento >= current_date)) AS cert,
            (SELECT count(*) FROM clinico.hc_alergias a JOIN clinico.historias_clinicas hc ON hc.id = a.historia_clinica_id
              WHERE hc.paciente_id = i.id AND a.severidad IN ('severa','anafilaxia') AND a.deleted_at IS NULL) AS alergia
       FROM unnest(:ids::bigint[]) AS i(id)`, { ids });
  for (const x of filas) m.set(Number(x.id), { saldo: Number(x.saldo ?? 0), estudios: Number(x.estudios), cert: !!x.cert, alergia: Number(x.alergia) });
  return m;
}

export async function listarPacientes(f: FiltrosPacientes): Promise<ListaPacientes> {
  // El total de la lista sale del mismo conteo de los chips (con el chip elegido, o «todos»): una consulta menos
  const [w, conteo] = await Promise.all([where(f), conteoChips(f)]);
  const total = f.chip && (CHIPS_PACIENTES as readonly string[]).includes(f.chip) ? conteo[f.chip as keyof ConteoChips] : conteo.todos;
  const pages = Math.max(1, Math.ceil(total / POR_PAGINA_PACIENTES));
  const page = Math.min(f.page, pages);
  const off = (page - 1) * POR_PAGINA_PACIENTES;
  const extra = [
    '(SELECT e.nombre FROM ocupacional.empresas e WHERE e.id = p.empresa_id) AS empresa_nombre',
    "array_to_string(p.etiquetas, ',') AS etiquetas", 'p.foto',
    "(SELECT max(c.fecha) FROM agenda.citas c WHERE c.paciente_id = p.id AND c.fecha <= now() AND c.estado <> 'cancelada' AND c.deleted_at IS NULL) AS ultima_visita",
  ].join(', ');
  const filas = await sel<Fila>(
    `SELECT p.id, p.codigo, p.nombre, p.apellido, p.sexo, p.cedula, p.pasaporte, p.fecha_nacimiento,
            p.telefono, p.email, p.direccion, p.creado_en AS created_at, extract(year FROM age(current_date, p.fecha_nacimiento))::int AS edad,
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
  return { pacientes, total, page, pages, desde: total ? off + 1 : 0, hasta: Math.min(total, off + POR_PAGINA_PACIENTES), conteo };
}
