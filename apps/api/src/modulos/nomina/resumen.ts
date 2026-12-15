import { GRUPO_OTROS, clasificarEmpresa, umbralesVigentes, type CategoriaEmpresa, type ResumenNomina, type SugerenciaCategoria, type TipoEmpleado } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { exigir, hoyRD, puede, veDetalle, type Quien } from './comun';
import { SALARIO_HOY } from './empleados-leer';
import { parametros } from './leer';

/**
 * Cifras de Nómina (nom-1) y el tamaño de la empresa que se ajusta solo (plan §2b, Carlos 9-dic-2026):
 * - trabajadores: empleados activos con contrato (todos menos los médicos por honorarios), también los socios con salario;
 * - ventas brutas de los últimos 12 meses: facturas emitidas menos notas de crédito, sin ITBIS y en pesos (la ley habla de
 *   ventas brutas, no de lo cobrado);
 * - predomina la categoría superior. Si la sugerida cambia, quien aprueba la nómina la confirma y queda en el historial.
 */
const TRABAJADORES = `SELECT count(*)::int AS n FROM nomina.empleados WHERE deleted_at IS NULL AND estado = 'activo' AND tipo <> 'honorarios'`;
const VENTAS = `SELECT coalesce(sum((CASE WHEN d.tipo = 'nota_credito' THEN -1 ELSE 1 END) * (d.subtotal - d.descuento)
    * coalesce(nullif(d.tasa_cambio, 0), 1)), 0)::float AS v
  FROM ventas.documentos d WHERE d.deleted_at IS NULL AND d.tipo IN ('factura', 'nota_credito')
    AND d.estado NOT IN ('borrador', 'anulada') AND d.fecha BETWEEN :d::date AND :h::date`;

export async function sugerencia(q: Quien): Promise<SugerenciaCategoria> {
  const h = hoyRD();
  const d = new Date(`${h}T12:00:00Z`);
  d.setUTCFullYear(d.getUTCFullYear() - 1);
  d.setUTCDate(d.getUTCDate() + 1);
  const desde = d.toISOString().slice(0, 10);
  const [t, v, par] = await Promise.all([uno<{ n: number }>(TRABAJADORES), uno<{ v: number }>(VENTAS, { d: desde, h }), parametros()]);
  const u = umbralesVigentes(par.parametros, h);
  const trabajadores = t?.n ?? 0, ventas = Math.round((v?.v ?? 0) * 100) / 100;
  const sugerida: CategoriaEmpresa | null = u ? clasificarEmpresa(trabajadores, ventas, u) : null;
  const vigente = par.categoria?.categoria ?? null;
  return { trabajadores, ventas, desde, hasta: h, sugerida, vigente, cambia: !!sugerida && sugerida !== vigente, puedeConfirmar: puede(q, 'puede_aprobar_nomina') };
}

export async function confirmarCategoria(q: Quien, p: Peticion) {
  exigir(q, 'puede_aprobar_nomina', 'Solo quien aprueba la nómina confirma el tamaño de la empresa.');
  const s = await sugerencia(q);
  if (!s.sugerida) throw new HttpError(409, 'Faltan los umbrales de MIPYME en los parámetros.', 'parametros');
  if (!s.cambia) throw new HttpError(409, 'La categoría vigente ya es la que sugieren los datos.', 'sin_cambio');
  await ej(`INSERT INTO nomina.categoria_empresa (categoria, vigente_desde, trabajadores, ventas_anuales, confirmado_por)
    VALUES (:c, :f, :t, :v, :uid)
    ON CONFLICT (vigente_desde) WHERE deleted_at IS NULL DO UPDATE SET categoria = EXCLUDED.categoria, trabajadores = EXCLUDED.trabajadores,
      ventas_anuales = EXCLUDED.ventas_anuales, confirmado_por = EXCLUDED.confirmado_por, creado_en = now()`,
  { c: s.sugerida, f: s.hasta, t: s.trabajadores, v: s.ventas, uid: q.uid });
  await registrarLog(q.uid, 'aprobar', 'nomina', `Tamaño de la empresa confirmado: ${s.sugerida} (${s.trabajadores} trabajadores, ventas RD$ ${s.ventas})`, p,
    { antes: { categoria: s.vigente }, nuevos: { categoria: s.sugerida } });
  return { mensaje: 'Tamaño de la empresa confirmado.' };
}

function juntarChicos(dep: ResumenNomina['porDepartamento']): ResumenNomina['porDepartamento'] {
  const chicos = dep.filter((d) => d.empleados < 3);
  if (!chicos.length) return dep;
  const otros = { nombre: GRUPO_OTROS, empleados: chicos.reduce((a, d) => a + d.empleados, 0), costo: Math.round(chicos.reduce((a, d) => a + d.costo, 0) * 100) / 100 };
  return [...dep.filter((d) => d.empleados >= 3), otros].sort((a, b) => b.costo - a.costo);
}

export async function resumen(q: Quien): Promise<ResumenNomina> {
  const hoy = hoyRD(), mes = `${hoy.slice(0, 7)}-01`;
  const [c, dep, tipos, venc, categoria] = await Promise.all([
    uno<{ activos: number; altas: number; bajas: number; costo: number; sin: number }>(`SELECT
        count(*) FILTER (WHERE e.estado = 'activo')::int AS activos,
        count(*) FILTER (WHERE e.ingreso >= :mes::date)::int AS altas,
        count(*) FILTER (WHERE e.estado = 'baja' AND e.salida >= :mes::date)::int AS bajas,
        coalesce(sum(${SALARIO_HOY}) FILTER (WHERE e.estado = 'activo'), 0)::float AS costo,
        count(*) FILTER (WHERE e.estado = 'activo' AND ${SALARIO_HOY} IS NULL)::int AS sin
      FROM nomina.empleados e WHERE e.deleted_at IS NULL`, { hoy, mes }),
    sel<{ nombre: string; empleados: number; costo: number }>(`SELECT coalesce(d.nombre, 'Sin departamento') AS nombre,
        count(*)::int AS empleados, coalesce(sum(${SALARIO_HOY}), 0)::float AS costo
      FROM nomina.empleados e LEFT JOIN nomina.departamentos d ON d.id = e.departamento_id
      WHERE e.deleted_at IS NULL AND e.estado = 'activo' GROUP BY 1 ORDER BY costo DESC, nombre LIMIT 12`, { hoy }),
    sel<{ tipo: TipoEmpleado; empleados: number }>(`SELECT tipo, count(*)::int AS empleados FROM nomina.empleados
      WHERE deleted_at IS NULL AND estado = 'activo' GROUP BY tipo ORDER BY 2 DESC`),
    sel<{ empleado: string; descripcion: string; vence: string }>(`SELECT e.nombres || ' ' || e.apellidos AS empleado, f.descripcion,
        to_char(f.vence, 'YYYY-MM-DD') AS vence
      FROM nomina.formacion f JOIN nomina.empleados e ON e.id = f.empleado_id
      WHERE f.deleted_at IS NULL AND e.deleted_at IS NULL AND e.estado = 'activo' AND f.vence <= :hoy::date + 60
      ORDER BY f.vence LIMIT 20`, { hoy }),
    sugerencia(q),
  ]);
  // D5 y SEG-4 (nom-9): quien solo ve Nómina no recibe nombres y los departamentos de menos de 3 personas van juntos
  const detalle = veDetalle(q);
  return {
    activos: c?.activos ?? 0, altasMes: c?.altas ?? 0, bajasMes: c?.bajas ?? 0, costoMensual: Math.round((c?.costo ?? 0) * 100) / 100,
    sinSalario: c?.sin ?? 0, porDepartamento: detalle ? dep : juntarChicos(dep), porTipo: tipos,
    vencimientos: detalle ? venc : [], vencenOcultos: detalle ? 0 : venc.length, categoria,
  };
}
