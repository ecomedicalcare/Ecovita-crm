import type { FiltrosPacientes, RapidoPaciente } from '@ecovita/shared';
import { COMPLETITUD, FROM, faltan, hayColumna, hayTabla, orden, sel, uno, where } from './filtros';

/**
 * Vista rápida (pmDetalle) y exportación a CSV (pmCsv). Las citas se buscan por paciente_id y, para datos antiguos,
 * también por nombre (como el CRM).
 */
const iso = (d: Date | null | undefined) => (d ? new Date(d).toISOString() : null);

export async function rapido(id: number): Promise<RapidoPaciente | null> {
  const emp = (await hayTabla('empresas')) ? '(SELECT e.nombre FROM empresas e WHERE e.id = p.empresa_id)' : 'NULL';
  const foto = (await hayColumna('pacientes', 'foto')) ? 'p.foto' : 'NULL';
  const r = await uno<Record<string, unknown>>(
    `SELECT p.id, p.codigo, p.nombre, p.apellido, p.sexo, p.cedula, p.pasaporte, DATE_FORMAT(p.fecha_nacimiento, '%Y-%m-%d') AS fecha_nacimiento,
            p.telefono, p.email, p.direccion, p.created_at, ${foto} AS foto, TIMESTAMPDIFF(YEAR, p.fecha_nacimiento, CURDATE()) AS edad,
            hc.id AS hc_id, hc.numero_expediente, hc.seguro_medico, hc.tipo_sangre, ${COMPLETITUD} AS completitud, ${emp} AS empresa
       ${FROM} WHERE p.id = :id LIMIT 1`,
    { id },
  );
  if (!r) return null;
  const nombre = `${String(r.nombre ?? '')} ${String(r.apellido ?? '')}`.trim();
  const citasCond = (await hayColumna('citas', 'paciente_id')) ? '(paciente_id = :id OR nombre = :nombre)' : 'nombre = :nombre';
  const cuenta = async (t: string, cond: string) => ((await hayTabla(t)) ? Number((await uno<{ n: number }>(`SELECT COUNT(*) AS n FROM ${t} WHERE ${cond}`, { id, nombre }))?.n ?? 0) : 0);
  const conteos = {
    citas: (await hayColumna('citas', 'nombre')) || (await hayColumna('citas', 'paciente_id')) ? await cuenta('citas', citasCond) : 0,
    evaluaciones: await cuenta('evaluaciones_medicas', "paciente_id = :id AND estado <> 'anulado'"),
    certificados: await cuenta('certificados_medicos', 'paciente_id = :id'),
    estudios: await cuenta('pacs_estudios', 'paciente_id = :id AND deleted_at IS NULL'),
    facturas: await cuenta('facturas', 'paciente_id = :id'),
    documentos: await cuenta('legal_documents_signed', 'patient_id = :id AND deleted_at IS NULL'),
    notas: await cuenta('notas_evolucion', 'paciente_id = :id AND deleted_at IS NULL'),
  };
  const prox = conteos.citas
    ? await uno<{ estudio: string | null; fecha: Date }>(`SELECT estudio, fecha FROM citas WHERE ${citasCond} AND fecha > NOW() ORDER BY fecha ASC LIMIT 1`, { id, nombre })
    : undefined;
  const saldo = (await hayTabla('facturas'))
    ? Number((await uno<{ s: number }>("SELECT COALESCE(SUM(saldo),0) AS s FROM facturas WHERE paciente_id = :id AND estado IN ('emitida','parcial') AND saldo > 0", { id }))?.s ?? 0)
    : 0;
  const alergias = r.hc_id && (await hayTabla('hc_alergias'))
    ? await sel<{ agente: string; severidad: string }>("SELECT agente, severidad FROM hc_alergias WHERE historia_clinica_id = :h ORDER BY FIELD(severidad,'anafilaxia','severa','moderada','leve') LIMIT 8", { h: r.hc_id })
    : [];
  const conFecha = !!r.fecha_nacimiento && !String(r.fecha_nacimiento).startsWith('0000');
  return {
    id: Number(r.id), codigo: (r.codigo as string) ?? null, nombreCompleto: nombre, iniciales: `${String(r.nombre ?? '')[0] ?? ''}${String(r.apellido ?? '')[0] ?? ''}`.toUpperCase(),
    sexo: (r.sexo as string) ?? null, edad: conFecha && r.edad !== null ? Number(r.edad) : null, foto: (r.foto as string) ?? null, cedula: (r.cedula as string) ?? null,
    pasaporte: (r.pasaporte as string) ?? null, telefono: (r.telefono as string) ?? null, email: (r.email as string) ?? null, direccion: (r.direccion as string) ?? null,
    empresa: (r.empresa as string) ?? null, hcId: r.hc_id ? Number(r.hc_id) : null, expediente: (r.numero_expediente as string) ?? null, seguro: (r.seguro_medico as string) ?? null,
    tipoSangre: (r.tipo_sangre as string) ?? null, completitud: Number(r.completitud), faltan: faltan(r as never).map((x) => x.txt), alta: iso(r.created_at as Date | null),
    conteos, proximaCita: prox ? { estudio: prox.estudio, fecha: iso(prox.fecha)! } : null, saldo, alergias,
  };
}

/** CSV del filtro actual (separado por «;», con BOM para que Excel lea los acentos y sin fórmulas inyectadas). */
export async function csv(f: FiltrosPacientes): Promise<string> {
  const w = await where(f);
  const emp = (await hayTabla('empresas')) ? '(SELECT e.nombre FROM empresas e WHERE e.id = p.empresa_id)' : 'NULL';
  const filas = await sel<Record<string, unknown>>(
    `SELECT p.codigo, p.nombre, p.apellido, p.sexo, DATE_FORMAT(p.fecha_nacimiento, '%Y-%m-%d') AS fn, TIMESTAMPDIFF(YEAR, p.fecha_nacimiento, CURDATE()) AS edad,
            p.cedula, p.pasaporte, p.nacionalidad, p.telefono, p.email, p.direccion, hc.numero_expediente, hc.seguro_medico, hc.tipo_sangre, ${emp} AS empresa,
            ${COMPLETITUD} AS completitud, DATE_FORMAT(p.created_at, '%Y-%m-%d %H:%i:%s') AS alta
       ${FROM} ${w.sql} ORDER BY ${orden(f.orden)}`,
    w.r,
  );
  const s = (v: unknown) => {
    const t = v === null || v === undefined ? '' : String(v);
    const sinFormula = t && '=+-@'.includes(t[0]!) ? `'${t}` : t;
    return /[";\n\r]/.test(sinFormula) ? `"${sinFormula.replace(/"/g, '""')}"` : sinFormula;
  };
  const cab = ['Código', 'Nombre', 'Apellido', 'Sexo', 'Nacimiento', 'Edad', 'Cédula', 'Pasaporte', 'Nacionalidad', 'Teléfono', 'Correo', 'Dirección',
    'Expediente', 'Seguro', 'Tipo de sangre', 'Empresa', 'Completitud %', 'Fecha de alta'];
  const lineas = filas.map((r) => [r.codigo, r.nombre, r.apellido, r.sexo, r.fn, r.fn ? r.edad : '', r.cedula, r.pasaporte, r.nacionalidad, r.telefono, r.email,
    r.direccion, r.numero_expediente, r.seguro_medico, r.tipo_sangre, r.empresa, r.completitud, r.alta].map(s).join(';'));
  return `﻿${[cab.join(';'), ...lineas].join('\r\n')}\r\n`;
}
