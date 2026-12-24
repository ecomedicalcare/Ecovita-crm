import type {
  EmpleadoNomFila, EnlacesNomina, EstructuraNomina, FichaEmpleado, ListaEmpleadosNomina, TipoEmpleado,
} from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { sel, uno } from '@/lib/pg';
import { hoyRD, veDetalle, type Quien } from './comun';

/**
 * Lecturas de empleados (nom-1): lista paginada con filtros, ficha completa, estructura y opciones para enlazar con
 * Usuarios y Médicos. El salario que se muestra es el vigente hoy; la cuenta del banco nunca sale entera.
 */
const POR_PAGINA = 25;
const F = (c: string) => `to_char(${c}, 'YYYY-MM-DD')`;
/** Salario vigente a una fecha (:hoy): el último del historial con vigencia hasta ese día. */
export const SALARIO_HOY = `(SELECT s.monto FROM nomina.salarios s WHERE s.empleado_id = e.id AND s.deleted_at IS NULL
  AND s.vigente_desde <= :hoy::date ORDER BY s.vigente_desde DESC LIMIT 1)`;
const TIPOS = new Set(['fijo', 'temporal', 'por_obra', 'medico_asalariado', 'honorarios']);

export async function listarEmpleados(q0: Quien, s: URLSearchParams): Promise<ListaEmpleadosNomina> {
  const detalle = veDetalle(q0); // D5: el salario de cada persona, solo quien calcula o aprueba
  const q = (s.get('q') ?? '').trim().slice(0, 80), estado = s.get('estado') ?? 'activo', tipo = s.get('tipo') ?? '';
  const dep = Number(s.get('dep')) || 0, pag = Math.max(1, Number(s.get('p')) || 1);
  const w = ['e.deleted_at IS NULL'];
  if (estado === 'activo' || estado === 'baja') w.push('e.estado = :estado');
  if (TIPOS.has(tipo)) w.push('e.tipo = :tipo');
  if (dep) w.push('e.departamento_id = :dep');
  if (q) w.push(`(e.nombres || ' ' || e.apellidos ILIKE :q OR e.documento ILIKE :q OR e.codigo ILIKE :q)`);
  const r = { uid: q0.uid, estado, tipo, dep, q: `%${q.replace(/[%_\\]/g, '\\$&')}%`, hoy: hoyRD(), lim: POR_PAGINA, off: (pag - 1) * POR_PAGINA };
  const [filas, t] = await Promise.all([
    sel<EmpleadoNomFila & { salario: string | null }>(`SELECT e.id::int, e.codigo, e.nombres || ' ' || e.apellidos AS nombre, e.documento,
        e.tipo, e.socio, coalesce(d.nombre, '') AS departamento, coalesce(c.nombre, '') AS cargo, coalesce(cc.nombre, '') AS centro,
        ${F('e.ingreso')} AS ingreso, e.estado, ${F('e.salida')} AS salida, ${SALARIO_HOY}::text AS salario,
        e.usuario_id IS NOT NULL AS usuario, e.medico_id IS NOT NULL AS medico, coalesce(e.usuario_id = :uid, false) AS propio
      FROM nomina.empleados e
      LEFT JOIN nomina.departamentos d ON d.id = e.departamento_id
      LEFT JOIN nomina.cargos c ON c.id = e.cargo_id
      LEFT JOIN nomina.centros_costo cc ON cc.id = e.centro_costo_id
      WHERE ${w.join(' AND ')} ORDER BY e.apellidos, e.nombres LIMIT :lim OFFSET :off`, r),
    uno<{ n: number }>(`SELECT count(*)::int AS n FROM nomina.empleados e WHERE ${w.join(' AND ')}`, r),
  ]);
  return { filas: filas.map((f) => ({ ...f, salario: f.salario === null || !detalle ? null : Number(f.salario) })), total: t?.n ?? 0, porPagina: POR_PAGINA };
}

export async function fichaEmpleado(q: Quien, id: number): Promise<FichaEmpleado> {
  const e = await uno<Record<string, unknown> & { tipo: TipoEmpleado; ultimos4: string | null; usuario: string; medico: string; liquidacion: unknown }>(
    `SELECT e.id::int, e.codigo, e.nombres, e.apellidos, e.documento, e.sexo, ${F('e.nacimiento')} AS nacimiento,
        coalesce(e.telefono, '') AS telefono, coalesce(e.correo, '') AS correo, coalesce(e.direccion, '') AS direccion,
        coalesce(e.nss, '') AS nss, e.tipo, e.socio, e.departamento_id::int, e.cargo_id::int, e.nivel_id::int,
        e.centro_costo_id::int, e.usuario_id::int, e.medico_id::int, ${F('e.ingreso')} AS ingreso, e.estado,
        ${F('e.salida')} AS salida, coalesce(e.motivo_salida, '') AS motivo_salida, e.forma_pago, coalesce(e.banco, '') AS banco,
        e.tipo_cuenta, e.cuenta_ultimos4 AS ultimos4, coalesce(e.emergencia_nombre, '') AS emergencia_nombre,
        coalesce(e.emergencia_telefono, '') AS emergencia_telefono, coalesce(e.emergencia_parentesco, '') AS emergencia_parentesco,
        coalesce(e.notas, '') AS notas,
        coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = e.usuario_id), '') AS usuario,
        coalesce((SELECT trim(m.nombre || ' ' || m.apellido) FROM clinico.medicos m WHERE m.id = e.medico_id), '') AS medico,
        (SELECT json_build_object('id', p.id, 'estado', p.estado) FROM nomina.liquidaciones l JOIN nomina.periodos p ON p.id = l.periodo_id
          WHERE l.empleado_id = e.id AND l.deleted_at IS NULL ORDER BY l.id DESC LIMIT 1) AS liquidacion
      FROM nomina.empleados e WHERE e.id = :id AND e.deleted_at IS NULL`, { id });
  if (!e) throw new HttpError(404, 'Ese empleado ya no existe: actualiza la lista.', 'no_encontrado');
  const [salarios, dependientes, formacion, documentos] = await Promise.all([
    sel<{ id: number; monto: string; vigenteDesde: string; motivo: string; por: string }>(`SELECT s.id::int, s.monto::text,
        ${F('s.vigente_desde')} AS "vigenteDesde", s.motivo,
        coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = s.creado_por), '') AS por
      FROM nomina.salarios s WHERE s.empleado_id = :id AND s.deleted_at IS NULL ORDER BY s.vigente_desde DESC`, { id }),
    sel<FichaEmpleado['dependientes'][number]>(`SELECT id::int, nombre, parentesco, ${F('nacimiento')} AS nacimiento,
        coalesce(documento, '') AS documento, adicional_sfs FROM nomina.dependientes
      WHERE empleado_id = :id AND deleted_at IS NULL ORDER BY nacimiento NULLS LAST, nombre`, { id }),
    sel<FichaEmpleado['formacion'][number]>(`SELECT id::int, tipo, descripcion, coalesce(institucion, '') AS institucion,
        coalesce(numero, '') AS numero, ${F('fecha')} AS fecha, ${F('vence')} AS vence FROM nomina.formacion
      WHERE empleado_id = :id AND deleted_at IS NULL ORDER BY tipo, fecha DESC NULLS LAST`, { id }),
    sel<FichaEmpleado['documentos'][number]>(`SELECT d.id::int, d.tipo, d.nombre, d.ext, d.bytes,
        to_char(d.creado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD') AS fecha,
        coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = d.subido_por), '') AS por
      FROM nomina.documentos d WHERE d.empleado_id = :id AND d.deleted_at IS NULL ORDER BY d.creado_en DESC`, { id }),
  ]);
  const { ultimos4, usuario, medico, liquidacion, ...datos } = e;
  return {
    datos: datos as FichaEmpleado['datos'], cuenta: ultimos4 ? `•••• ${ultimos4}` : null, usuario, medico,
    liquidacion: (liquidacion as FichaEmpleado['liquidacion']) ?? null,
    // D5: el historial de salarios, solo quien calcula o aprueba
    salarios: veDetalle(q) ? salarios.map((s) => ({ ...s, monto: Number(s.monto) })) : [], dependientes, formacion, documentos,
  };
}

export async function estructura(): Promise<EstructuraNomina> {
  const [departamentos, cargos, niveles, centros] = await Promise.all([
    sel<EstructuraNomina['departamentos'][number]>(`SELECT d.id::int, d.nombre, (SELECT count(*)::int FROM nomina.empleados e
        WHERE e.departamento_id = d.id AND e.estado = 'activo' AND e.deleted_at IS NULL) AS empleados
      FROM nomina.departamentos d WHERE d.deleted_at IS NULL ORDER BY d.nombre`),
    sel<{ id: number; nombre: string; departamento_id: number | null; empleados: number }>(`SELECT c.id::int, c.nombre,
        c.departamento_id::int, (SELECT count(*)::int FROM nomina.empleados e
        WHERE e.cargo_id = c.id AND e.estado = 'activo' AND e.deleted_at IS NULL) AS empleados
      FROM nomina.cargos c WHERE c.deleted_at IS NULL ORDER BY c.nombre`),
    sel<{ id: number; cargo_id: number; nivel: string; minimo: string; maximo: string }>(`SELECT id::int, cargo_id::int, nivel,
        minimo::text, maximo::text FROM nomina.cargo_niveles WHERE deleted_at IS NULL ORDER BY minimo, nivel`),
    sel<EstructuraNomina['centros'][number]>(`SELECT cc.id::int, cc.codigo, cc.nombre, (SELECT count(*)::int FROM nomina.empleados e
        WHERE e.centro_costo_id = cc.id AND e.estado = 'activo' AND e.deleted_at IS NULL) AS empleados
      FROM nomina.centros_costo cc WHERE cc.deleted_at IS NULL ORDER BY cc.codigo`),
  ]);
  return {
    departamentos, centros,
    cargos: cargos.map((c) => ({ ...c, niveles: niveles.filter((n) => n.cargo_id === c.id)
      .map((n) => ({ id: n.id, nivel: n.nivel, minimo: Number(n.minimo), maximo: Number(n.maximo) })) })),
  };
}

/** Usuarios y médicos activos para enlazar; se marcan los que ya son de otro empleado. */
export async function enlaces(): Promise<EnlacesNomina> {
  const [usuarios, medicos] = await Promise.all([
    sel<EnlacesNomina['usuarios'][number]>(`SELECT u.id::int, coalesce(nullif(u.nombre, ''), u.usuario) AS nombre,
        CASE WHEN EXISTS (SELECT 1 FROM nomina.empleados e WHERE e.usuario_id = u.id AND e.deleted_at IS NULL) THEN 'Ya enlazado' ELSE u.usuario END AS detalle
      FROM seguridad.usuarios u WHERE u.deleted_at IS NULL AND u.activo ORDER BY 2 LIMIT 500`),
    sel<EnlacesNomina['medicos'][number]>(`SELECT m.id::int, trim(m.nombre || ' ' || m.apellido) AS nombre,
        CASE WHEN EXISTS (SELECT 1 FROM nomina.empleados e WHERE e.medico_id = m.id AND e.deleted_at IS NULL) THEN 'Ya enlazado'
             ELSE coalesce(m.exequatur, '') END AS detalle
      FROM clinico.medicos m WHERE m.deleted_at IS NULL AND m.activo ORDER BY 2 LIMIT 500`),
  ]);
  return { usuarios, medicos };
}
