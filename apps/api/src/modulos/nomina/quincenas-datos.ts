import { createHash } from 'node:crypto';
import {
  calcularRecibo, escalaVigente, finQuincena, nombreQuincena, novedadAplica, parametroVigente, sumarQuincenas,
  type AvisoRecibo, type CuotaCalculo, type NovedadCalculo, type ParametrosCalculo, type PrimeraQuincena, type Recibo,
} from '@ecovita/shared';
import { sel, uno, type Cliente } from '@/lib/pg';
import { parametros } from './leer';
import { ausenciasPendientes, ausenciasQuincena } from './ausencias-datos';

/**
 * Junta los datos de una quincena y corre el motor de shared para cada empleado (nom-3). No escribe nada: calcular y
 * aprobar lo usan igual, y aprobar compara la firma para saber si algo cambió desde el cálculo.
 */
export interface ReciboArmado { empleadoId: number; nombre: string; salario: number; usuarioId: number | null; r: Recibo }
export interface QuincenaArmada { recibos: ReciboArmado[]; avisos: AvisoRecibo[]; firma: string }

const n = (v: string | null | undefined) => Number(v ?? 0);

/** Los que el cálculo no puede suponer: si falta uno, la quincena no se aprueba (FIN-3). */
const OBLIGATORIOS = ['afp_empleado', 'sfs_empleado', 'afp_empleador', 'sfs_empleador', 'srl_empleador', 'infotep_empleador',
  'tss_salario_referencia', 'tss_tope_afp_salarios', 'tss_tope_sfs_salarios', 'tss_tope_srl_salarios'];
const USADOS = [...OBLIGATORIOS, 'infotep_empleado_bonificacion', 'sfs_dependiente_adicional', 'salario_diario_divisor'];

export async function parametrosA(q: string): Promise<{ p: ParametrosCalculo; avisos: AvisoRecibo[] }> {
  const { parametros: lista, isr, categoria } = await parametros(finQuincena(q));
  const fila = (clave: string) => parametroVigente(lista, clave, q);
  const v = (clave: string) => fila(clave)?.valor ?? null;
  const pct = (clave: string) => v(clave) ?? 0;
  const ref = pct('tss_salario_referencia');
  const avisos: AvisoRecibo[] = [];
  const faltan = OBLIGATORIOS.filter((k) => v(k) === null);
  if (faltan.length) avisos.push({ clave: 'parametro_falta', texto: `Faltan parámetros de ley para esta fecha: ${faltan.join(', ')}. Cárgalos en Configuraciones › Nómina y personal › Reglas de ley.`, bloquea: true });
  const min = categoria ? `salario_minimo_${categoria.categoria}` : null;
  const prensa = [...USADOS, ...(min ? [min] : [])].filter((k) => fila(k)?.verificacion === 'prensa');
  if (prensa.length) avisos.push({ clave: 'parametro_por_confirmar', texto: `Valores tomados de la prensa, por confirmar con el documento oficial: ${prensa.join(', ')}.`, bloquea: false });
  const p: ParametrosCalculo = {
    afpEmpleado: pct('afp_empleado'), sfsEmpleado: pct('sfs_empleado'), afpEmpleador: pct('afp_empleador'),
    sfsEmpleador: pct('sfs_empleador'), srl: pct('srl_empleador'), infotep: pct('infotep_empleador'),
    topeAfp: ref * pct('tss_tope_afp_salarios'), topeSfs: ref * pct('tss_tope_sfs_salarios'), topeSrl: ref * pct('tss_tope_srl_salarios'),
    costoDependiente: v('sfs_dependiente_adicional'), divisorDiario: v('salario_diario_divisor') ?? 23.83,
    escala: escalaVigente(isr, q), minimo: min ? v(min) : null, infotepBonificacion: pct('infotep_empleado_bonificacion'),
  };
  return { p, avisos };
}

interface Emp { id: number; nombre: string; ingreso: string; salida: string | null; usuario_id: number | null; salario: string | null; dep: number }

/** Empleados de nómina (sin honorarios) que trabajaron algún día de la quincena, con su salario vigente a su cierre. */
const empleados = (q: string, c?: Cliente) => sel<Emp>(`SELECT e.id::int, e.nombres || ' ' || e.apellidos AS nombre,
    to_char(e.ingreso, 'YYYY-MM-DD') AS ingreso, to_char(e.salida, 'YYYY-MM-DD') AS salida, e.usuario_id::int,
    (SELECT s.monto FROM nomina.salarios s WHERE s.empleado_id = e.id AND s.deleted_at IS NULL AND s.vigente_desde <= :fin::date
      ORDER BY s.vigente_desde DESC LIMIT 1)::text AS salario,
    (SELECT count(*)::int FROM nomina.dependientes d WHERE d.empleado_id = e.id AND d.adicional_sfs AND d.deleted_at IS NULL) AS dep
  FROM nomina.empleados e
  WHERE e.deleted_at IS NULL AND e.tipo <> 'honorarios' AND e.ingreso <= :fin::date AND (e.salida IS NULL OR e.salida >= :q::date)
    -- nom-8: desde la quincena que paga su liquidación, no entra en la nómina
    AND NOT EXISTS (SELECT 1 FROM nomina.liquidaciones l WHERE l.empleado_id = e.id AND l.deleted_at IS NULL AND l.desde_quincena <= :q::date)
  ORDER BY e.apellidos, e.nombres`, { q, fin: finQuincena(q) }, c);

type Nov = NovedadCalculo & { empleado_id: number; repeticion: 'unica' | 'fija'; desde: string; hasta: string | null };
const novedades = (q: string, c?: Cliente) => sel<Nov & { monto: string }>(`SELECT n.id::int, n.empleado_id::int, n.concepto_id::int,
    k.clave, k.nombre, k.tipo, k.cotiza_tss, k.grava_isr, k.base_legal, n.monto::text, n.repeticion,
    to_char(n.desde, 'YYYY-MM-DD') AS desde, to_char(n.hasta, 'YYYY-MM-DD') AS hasta
  FROM nomina.novedades n JOIN nomina.conceptos k ON k.id = n.concepto_id
  WHERE n.deleted_at IS NULL AND n.estado = 'aprobada' AND n.desde <= :q::date AND (n.hasta IS NULL OR n.hasta >= :q::date)
  ORDER BY n.id`, { q }, c);

/** Cuotas pendientes de préstamos activos hasta esta quincena (también las atrasadas), por lo que falta de cada una. */
const cuotas = (q: string, c?: Cliente) => sel<CuotaCalculo & { empleado_id: number; monto: string }>(`SELECT k.id::int, k.prestamo_id::int, k.numero,
    (k.monto - k.cobrado)::text AS monto, p.tipo, p.empleado_id::int
  FROM nomina.prestamo_cuotas k JOIN nomina.prestamos p ON p.id = k.prestamo_id
  WHERE p.deleted_at IS NULL AND p.estado = 'activo' AND k.estado = 'pendiente' AND k.monto > k.cobrado AND k.quincena <= :q::date
  ORDER BY k.quincena, k.prestamo_id`, { q }, c);

/** Lo retenido en la 1.ª quincena del mes, ya guardado (D2). */
const primeras = (q1: string, c?: Cliente) => sel<{ empleado_id: number } & Record<keyof PrimeraQuincena, string>>(`SELECT r.empleado_id::int,
    r.cotizable::text, r.gravable::text, r.afp::text, r.sfs::text, r.dependientes::text, r.isr::text,
    r.afp_empleador::text AS "afpEmpleador", r.sfs_empleador::text AS "sfsEmpleador", r.srl::text
  FROM nomina.recibos r JOIN nomina.periodos p ON p.id = r.periodo_id WHERE p.tipo = 'quincena' AND p.quincena = :q1::date`, { q1 }, c);

/** Calcula la quincena completa. En la 2.ª, si la 1.ª no está en Ecognia, la simula (se supone retenida la mitad). */
export async function armarQuincena(q: string, c?: Cliente): Promise<QuincenaArmada> {
  const [{ p, avisos }, emps, novs, cts, aus] = await Promise.all([parametrosA(q), empleados(q, c), novedades(q, c), cuotas(q, c), ausenciasQuincena(q, c)]);
  let previas: Map<number, PrimeraQuincena> | null = null;
  if (q.endsWith('-16')) {
    const q1 = sumarQuincenas(q, -1);
    const per = await uno<{ estado: string }>(`SELECT estado FROM nomina.periodos WHERE tipo = 'quincena' AND quincena = :q1::date`, { q1 }, c);
    if (per) {
      previas = new Map((await primeras(q1, c)).map((f) => [f.empleado_id, {
        cotizable: n(f.cotizable), gravable: n(f.gravable), afp: n(f.afp), sfs: n(f.sfs), dependientes: n(f.dependientes),
        isr: n(f.isr), afpEmpleador: n(f.afpEmpleador), sfsEmpleador: n(f.sfsEmpleador), srl: n(f.srl) }]));
      if (per.estado === 'calculada') avisos.push({ clave: 'primera', texto: `Aprueba primero la ${nombreQuincena(q1)}: esta ajusta el mes con lo que se retuvo en ella.`, bloquea: true });
    } else {
      const sim = await armarQuincena(q1, c);
      previas = new Map(sim.recibos.map((x) => [x.empleadoId, { cotizable: x.r.cotizable, gravable: x.r.gravable, ...x.r.retenido }]));
      avisos.push({ clave: 'simulada', texto: `La ${nombreQuincena(q1)} no está en Ecognia: el ajuste del mes supone que en ella se retuvo la mitad.`, bloquea: false });
    }
  }
  const sinSalario = emps.filter((e) => e.salario === null);
  if (sinSalario.length) avisos.push({ clave: 'sin_salario', texto: `Sin salario registrado (no entran): ${sinSalario.map((e) => e.nombre).join(', ')}.`, bloquea: false });
  const pendientes = await uno<{ n: number }>(`SELECT count(*)::int AS n FROM nomina.novedades WHERE deleted_at IS NULL AND estado = 'pendiente'
    AND desde <= :q::date AND (hasta IS NULL OR hasta >= :q::date)`, { q }, c);
  const ausP = await ausenciasPendientes(q, c);
  if (ausP) avisos.push({ clave: 'ausencias', texto: `${ausP} ausencia(s) que tocan esta quincena siguen pendientes de aprobar: no entran hasta que se aprueben.`, bloquea: false });
  if (pendientes?.n) avisos.push({ clave: 'pendientes', texto: `${pendientes.n} novedad(es) de esta quincena siguen pendientes de aprobar: no entran hasta que se aprueben.`, bloquea: false });

  const recibos: ReciboArmado[] = emps.filter((e) => e.salario !== null).map((e) => {
    const salario = n(e.salario);
    const r = calcularRecibo({
      quincena: q, salarioMensual: salario, ingreso: e.ingreso, salida: e.salida, dependientes: e.dep,
      novedades: novs.filter((x) => x.empleado_id === e.id && novedadAplica(x, q)).map((x) => ({ ...x, monto: n(x.monto) })),
      cuotas: cts.filter((k) => k.empleado_id === e.id).map((k) => ({ id: k.id, prestamo_id: k.prestamo_id, numero: k.numero, tipo: k.tipo, monto: n(k.monto) })),
      primera: previas?.get(e.id) ?? null, p, ausencias: aus.get(e.id) ?? [],
    });
    return { empleadoId: e.id, nombre: e.nombre, salario, usuarioId: e.usuario_id, r };
  });
  const huella = recibos.map((x) => [x.empleadoId, x.r.neto, x.r.costo.total, x.r.lineas.map((l) => [l.clave, l.monto, l.origen?.id ?? 0, l.origen?.numero ?? 0])]);
  return { recibos, avisos, firma: createHash('sha256').update(JSON.stringify([huella, avisos.map((a) => a.clave)])).digest('hex') };
}
