import type { FiltrosPacientes, RapidoPaciente } from '@ecovita/shared';
import { COMPLETITUD, FROM, faltan, orden, sel, uno, where } from './filtros';

/**
 * Vista rápida (pmDetalle) y exportación a CSV (pmCsv). Las citas se buscan por paciente_id y, para datos antiguos,
 * también por nombre (como el CRM).
 */
const iso = (d: Date | null | undefined) => (d ? new Date(d).toISOString() : null);
const EMP = '(SELECT e.nombre FROM ocupacional.empresas e WHERE e.id = p.empresa_id)';

export async function rapido(id: number): Promise<RapidoPaciente | null> {
  const r = await uno<Record<string, unknown>>(
    `SELECT p.id, p.codigo, p.nombre, p.apellido, p.sexo, p.cedula, p.pasaporte, p.fecha_nacimiento,
            p.telefono, p.email, p.direccion, p.creado_en AS created_at, p.foto, extract(year FROM age(current_date, p.fecha_nacimiento))::int AS edad,
            hc.id AS hc_id, hc.numero_expediente, hc.seguro_medico, hc.tipo_sangre, ${COMPLETITUD} AS completitud, ${EMP} AS empresa
       ${FROM} WHERE p.id = :id AND p.deleted_at IS NULL LIMIT 1`,
    { id },
  );
  if (!r) return null;
  const nombre = `${String(r.nombre ?? '')} ${String(r.apellido ?? '')}`.trim();
  const citasCond = '(paciente_id = :id OR nombre = :nombre) AND deleted_at IS NULL';
  const cuenta = async (t: string, cond: string) => Number((await uno<{ n: number }>(`SELECT count(*) AS n FROM ${t} WHERE ${cond}`, { id, nombre }))?.n ?? 0);
  const conteos = {
    citas: await cuenta('agenda.citas', citasCond),
    evaluaciones: await cuenta('clinico.evaluaciones', "paciente_id = :id AND estado <> 'anulado' AND deleted_at IS NULL"),
    certificados: await cuenta('documentos.certificados', 'paciente_id = :id AND deleted_at IS NULL'),
    estudios: await cuenta('pacs.estudios', 'paciente_id = :id AND deleted_at IS NULL'),
    facturas: await cuenta('ventas.documentos', "paciente_id = :id AND tipo = 'factura' AND estado <> 'borrador' AND deleted_at IS NULL"),
    documentos: await cuenta('documentos.medico_legales', 'paciente_id = :id AND deleted_at IS NULL'),
    notas: await cuenta('clinico.notas_evolucion', 'paciente_id = :id AND deleted_at IS NULL'),
  };
  const prox = conteos.citas
    ? await uno<{ estudio: string | null; fecha: Date }>(`SELECT estudio, fecha FROM agenda.citas WHERE ${citasCond} AND fecha > now() ORDER BY fecha ASC LIMIT 1`, { id, nombre })
    : undefined;
  const saldo = Number((await uno<{ s: number }>("SELECT coalesce(sum(total - acreditado - pagado),0) AS s FROM ventas.documentos WHERE paciente_id = :id AND tipo = 'factura' AND estado IN ('emitida','parcial') AND deleted_at IS NULL", { id }))?.s ?? 0);
  const alergias = r.hc_id
    ? await sel<{ agente: string; severidad: string }>(
        `SELECT agente, severidad FROM clinico.hc_alergias WHERE historia_clinica_id = :h AND deleted_at IS NULL
          ORDER BY coalesce(array_position(ARRAY['anafilaxia','severa','moderada','leve'], severidad::text), 0) LIMIT 8`, { h: r.hc_id })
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
  const filas = await sel<Record<string, unknown>>(
    `SELECT p.codigo, p.nombre, p.apellido, p.sexo, p.fecha_nacimiento AS fn, extract(year FROM age(current_date, p.fecha_nacimiento))::int AS edad,
            p.cedula, p.pasaporte, p.nacionalidad, p.telefono, p.email, p.direccion, hc.numero_expediente, hc.seguro_medico, hc.tipo_sangre, ${EMP} AS empresa,
            ${COMPLETITUD} AS completitud, to_char(p.creado_en, 'YYYY-MM-DD HH24:MI:SS') AS alta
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
