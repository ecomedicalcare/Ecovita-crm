import {
  FABRICA_DECL, VENCIMIENTOS_DEF, configDeclSchema, type ConfigDecl, type EmpleadoDecl, type FormatoDecl, type NovedadTss,
  type Plantilla,
} from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';

/**
 * Datos de las declaraciones (nom-7d): la configuración del centro, lo que se declara de cada mes (sumando las dos
 * quincenas aprobadas), las novedades de la TSS (salen solas de la ficha y del historial de salarios, D2) y la planilla
 * del Ministerio. Nada de esto pasa por la bitácora con salarios: solo el hecho de exportar (SEG-7).
 */
export const CLAVE_DECL = 'nom_decl_config';

export async function configDecl(): Promise<ConfigDecl> {
  const t = await cfgTexto(CLAVE_DECL, '');
  try {
    const r = configDeclSchema.safeParse(t ? JSON.parse(t) : {});
    if (r.success) return r.data;
  } catch {
    /* configuración dañada: se usa la de fábrica */
  }
  return { formatos: { tss_am: null, tss_nv: null, dgt3: null, dgt4: null }, vencimientos: VENCIMIENTOS_DEF };
}
export const plantillaDe = (c: ConfigDecl, t: FormatoDecl): Plantilla => c.formatos[t] ?? FABRICA_DECL[t];

const finDeMes = `(date_trunc('month', :mes::date) + interval '1 month - 1 day')::date`;

/** Estado de las quincenas del mes: cuántas hay y cuántas faltan por aprobar. */
export async function quincenasMes(mes: string) {
  const r = await uno<{ n: number; sin: number }>(
    `SELECT count(*) FILTER (WHERE tipo = 'quincena')::int AS n, count(*) FILTER (WHERE estado = 'calculada')::int AS sin FROM nomina.periodos
    WHERE quincena BETWEEN :mes::date AND ${finDeMes}`,
    { mes },
  );
  return r ?? { n: 0, sin: 0 };
}
/** Por qué todavía no se puede declarar el mes, o null. FIN-1 (nom-9): el mes se declara con sus dos quincenas aprobadas. */
export function motivoMes(q: { n: number; sin: number }) {
  if (!q.n) return 'No hay quincenas calculadas en este mes.';
  if (q.n < 2) return 'Falta la 2.ª quincena del mes: calcúlala y apruébala antes de declarar.';
  if (q.sin) return 'Aprueba las quincenas del mes antes de declarar.';
  return null;
}

const PERSONA = `e.codigo, e.documento, e.nss, e.nombres, e.apellidos, e.sexo, to_char(e.nacimiento, 'YYYY-MM-DD') AS nacimiento`;

/**
 * Lo de cada empleado en el mes (las dos quincenas aprobadas o pagadas sumadas). FIN-2 (nom-9): el INFOTEP incluye el
 * 0,5 % que se le descuenta al empleado sobre la bonificación (línea `infotep_bonificacion`), para que se declare y se
 * pague con la TSS y la cuenta «INFOTEP por pagar» quede en cero.
 */
export async function resumenMes(mes: string) {
  return sel<EmpleadoDecl & { tss: number; infotep: number }>(
    `SELECT ${PERSONA}, sum(r.cotizable)::float AS cotizable, sum(r.gravable)::float AS gravable, sum(r.bruto)::float AS bruto,
      sum(r.isr)::float AS isr, max(r.salario_mensual)::float AS salario,
      sum(r.afp + r.sfs + r.dependientes + r.afp_empleador + r.sfs_empleador + r.srl)::float AS tss, sum(r.infotep + coalesce(ib.m, 0))::float AS infotep
    FROM nomina.recibos r JOIN nomina.periodos p ON p.id = r.periodo_id JOIN nomina.empleados e ON e.id = r.empleado_id
    LEFT JOIN (SELECT recibo_id, sum(monto) AS m FROM nomina.recibo_lineas WHERE clave = 'infotep_bonificacion' GROUP BY recibo_id) ib ON ib.recibo_id = r.id
    WHERE p.quincena BETWEEN :mes::date AND ${finDeMes} AND p.estado IN ('aprobada', 'pagada')
    GROUP BY e.id ORDER BY e.apellidos, e.nombres`,
    { mes },
  );
}
export const totalesMes = (filas: readonly { tss: number; infotep: number; isr?: number }[]) => {
  const r = (n: number) => Math.round(n * 100) / 100;
  return {
    tss: r(filas.reduce((s, f) => s + f.tss, 0)),
    infotep: r(filas.reduce((s, f) => s + f.infotep, 0)),
    isr: r(filas.reduce((s, f) => s + (f.isr ?? 0), 0)),
  };
};

type FilaNov = EmpleadoDecl & { clave: string; tipo: NovedadTss['tipo']; fecha: string; cargo: string | null };
/** Ingresos, salidas y cambios de salario del mes (el salario de ingreso no cuenta: ya va en el ingreso). */
export async function novedadesMes(mes: string): Promise<FilaNov[]> {
  const salario = `(SELECT s.monto FROM nomina.salarios s WHERE s.empleado_id = e.id AND s.deleted_at IS NULL AND s.vigente_desde <= :f
    ORDER BY s.vigente_desde DESC LIMIT 1)::float`;
  return sel<FilaNov>(
    `SELECT * FROM (
      SELECT 'ingreso:' || e.id AS clave, 'ingreso' AS tipo, to_char(e.ingreso, 'YYYY-MM-DD') AS fecha, ${PERSONA}, c.nombre AS cargo,
        ${salario.replace(':f', 'e.ingreso')} AS salario
      FROM nomina.empleados e LEFT JOIN nomina.cargos c ON c.id = e.cargo_id
      WHERE e.deleted_at IS NULL AND e.ingreso BETWEEN :mes::date AND ${finDeMes}
      UNION ALL
      SELECT 'salida:' || e.id, 'salida', to_char(e.salida, 'YYYY-MM-DD'), ${PERSONA}, c.nombre, ${salario.replace(':f', 'e.salida')}
      FROM nomina.empleados e LEFT JOIN nomina.cargos c ON c.id = e.cargo_id
      WHERE e.deleted_at IS NULL AND e.salida BETWEEN :mes::date AND ${finDeMes}
      UNION ALL
      SELECT 'salario:' || s.id, 'salario', to_char(s.vigente_desde, 'YYYY-MM-DD'), ${PERSONA}, c.nombre, s.monto::float
      FROM nomina.salarios s JOIN nomina.empleados e ON e.id = s.empleado_id LEFT JOIN nomina.cargos c ON c.id = e.cargo_id
      WHERE s.deleted_at IS NULL AND e.deleted_at IS NULL AND s.vigente_desde BETWEEN :mes::date AND ${finDeMes}
        AND s.vigente_desde > e.ingreso
      UNION ALL
      SELECT 'licencia:' || a.id, 'licencia', to_char(a.desde, 'YYYY-MM-DD'), ${PERSONA}, c.nombre, ${salario.replace(':f', 'a.desde')}
      FROM nomina.ausencias a JOIN nomina.empleados e ON e.id = a.empleado_id LEFT JOIN nomina.cargos c ON c.id = e.cargo_id
      WHERE a.deleted_at IS NULL AND e.deleted_at IS NULL AND a.estado = 'aprobada' AND a.tipo IN ('enfermedad', 'maternidad')
        AND a.desde BETWEEN :mes::date AND ${finDeMes}
    ) x ORDER BY fecha, apellidos`,
    { mes },
  );
}

/** Excluidas guardadas en la declaración de novedades del mes. */
export async function excluidasMes(mes: string) {
  const r = await uno<{ x: { clave: string; motivo: string }[] }>(
    `SELECT excluidas AS x FROM nomina.declaraciones WHERE tipo = 'tss_nv' AND periodo = :mes AND deleted_at IS NULL`,
    { mes },
  );
  return r?.x ?? [];
}

/** La planilla del personal al cierre del año (DGT-3): quienes estaban activos el 31 de diciembre. */
export async function planillaAnio(anio: number) {
  const f = `${anio}-12-31`;
  return sel<EmpleadoDecl>(
    `SELECT ${PERSONA}, c.nombre AS cargo, d.nombre AS departamento, e.tipo, to_char(e.ingreso, 'YYYY-MM-DD') AS ingreso,
      (SELECT s.monto FROM nomina.salarios s WHERE s.empleado_id = e.id AND s.deleted_at IS NULL AND s.vigente_desde <= :f
        ORDER BY s.vigente_desde DESC LIMIT 1)::float AS salario
    FROM nomina.empleados e LEFT JOIN nomina.cargos c ON c.id = e.cargo_id LEFT JOIN nomina.departamentos d ON d.id = e.departamento_id
    WHERE e.deleted_at IS NULL AND e.tipo <> 'honorarios' AND e.ingreso <= :f AND (e.salida IS NULL OR e.salida > :f)
    ORDER BY e.apellidos, e.nombres`,
    { f },
  );
}

/** IR-13: por empleado y por mes, lo gravado y lo retenido en el año. */
export async function resumenAnio(anio: number) {
  return sel<{ documento: string; nombre: string; mes: number; gravable: number; exento: number; isr: number }>(
    `SELECT e.documento, e.nombres || ' ' || e.apellidos AS nombre, extract(month FROM p.quincena)::int AS mes,
      sum(r.gravable)::float AS gravable, greatest(sum(r.bruto - r.cotizable), 0)::float AS exento, sum(r.isr)::float AS isr
    FROM nomina.recibos r JOIN nomina.periodos p ON p.id = r.periodo_id JOIN nomina.empleados e ON e.id = r.empleado_id
    WHERE extract(year FROM p.quincena) = :anio AND p.estado IN ('aprobada', 'pagada')
    GROUP BY e.id, e.documento, e.nombres, e.apellidos, mes ORDER BY e.apellidos, e.nombres, mes`,
    { anio },
  );
}
