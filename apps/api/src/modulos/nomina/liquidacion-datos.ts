import { createHash } from 'node:crypto';
import {
  antiguedadSalida, calcularLiquidacion, calcularRegalia, finQuincena, mesesRegalia, nombreQuincena, novedadAplica, plazoDgt, quincenaDe,
  reciboRegalia, salarioEn, salarioPromedio, salarioQuincena, sumarAnios, sumarDiasF, sumarQuincenas, vacacionesPendientes,
  type CausaSalida, type DetalleLiquidacion, type ExtraSalario, type PrimeraQuincena,
} from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, uno, type Cliente } from '@/lib/pg';
import { ausenciasQuincena, paramsVac, saldoEmpleado } from './ausencias-datos';
import { params, salarios } from './especiales-datos';
import { parametrosA, type QuincenaArmada } from './quincenas-datos';

/**
 * Datos de la liquidación (nom-8, docs/propuesta-nom-salidas.md, Carlos 15-dic-2026): junta lo del empleado y corre el
 * motor de shared. No escribe: calcular y aprobar lo usan igual, y aprobar compara la firma.
 */
export type LiquidacionArmada = QuincenaArmada & { detalle: DetalleLiquidacion; desde: string };
const n = (v: string | number | null | undefined) => Number(v ?? 0);
const r2 = (x: number) => Math.round((x + Number.EPSILON) * 100) / 100;

interface Liq {
  id: number; empleado_id: number; causa: CausaSalida; aviso: string; salida: string; preaviso_dado: boolean; pactado: string | null;
  nota_pactado: string | null; motivo: string; dgt: string | null; nombre: string; documento: string; cargo: string; ingreso: string;
  usuario_id: number | null; dep: number;
}
const leer = (periodo: number, c?: Cliente) => uno<Liq>(`SELECT l.id::int, l.empleado_id::int, l.causa, l.aviso::text, l.salida::text,
    l.preaviso_dado, l.pactado::text, l.nota_pactado, l.motivo, l.dgt_comunicada::text AS dgt, e.nombres || ' ' || e.apellidos AS nombre,
    e.documento, coalesce((SELECT k.nombre FROM nomina.cargos k WHERE k.id = e.cargo_id), '') AS cargo, e.ingreso::text, e.usuario_id::int,
    (SELECT count(*)::int FROM nomina.dependientes d WHERE d.empleado_id = e.id AND d.adicional_sfs AND d.deleted_at IS NULL) AS dep
  FROM nomina.liquidaciones l JOIN nomina.empleados e ON e.id = l.empleado_id WHERE l.periodo_id = :periodo AND l.deleted_at IS NULL`, { periodo }, c);

/** Lo devengado por quincena aprobada en un rango: salario, ausencias pagadas y conceptos del salario ordinario (D2). */
const devengado = (e: number, desde: string, hasta: string, c?: Cliente) => sel<{ q: string; monto: string }>(`SELECT to_char(p.quincena, 'YYYY-MM-DD') AS q,
    sum(CASE WHEN l.tipo = 'ingreso' THEN l.monto ELSE -l.monto END)::text AS monto
  FROM nomina.recibos r JOIN nomina.periodos p ON p.id = r.periodo_id JOIN nomina.recibo_lineas l ON l.recibo_id = r.id
  LEFT JOIN nomina.novedades nv ON l.origen_tipo = 'novedad' AND nv.id = l.origen_id LEFT JOIN nomina.conceptos k ON k.id = nv.concepto_id
  WHERE r.empleado_id = :e AND p.tipo = 'quincena' AND p.estado <> 'calculada' AND p.quincena BETWEEN :desde::date AND :hasta::date
    AND (l.clave = 'salario' OR l.origen_tipo = 'ausencia' OR coalesce(k.regalia, false))
  GROUP BY p.quincena`, { e, desde, hasta }, c);

/** Lo retenido en las quincenas aprobadas de un mes (para cerrar el mes en la liquidación). */
const retenidoMes = (e: number, desde: string, hasta: string, c?: Cliente) => uno<Record<keyof PrimeraQuincena, string> & { n: number }>(`SELECT count(*)::int AS n,
    sum(r.cotizable)::text AS cotizable, sum(r.gravable)::text AS gravable, sum(r.afp)::text AS afp, sum(r.sfs)::text AS sfs,
    sum(r.dependientes)::text AS dependientes, sum(r.isr)::text AS isr, sum(r.afp_empleador)::text AS "afpEmpleador",
    sum(r.sfs_empleador)::text AS "sfsEmpleador", sum(r.srl)::text AS srl
  FROM nomina.recibos r JOIN nomina.periodos p ON p.id = r.periodo_id
  WHERE r.empleado_id = :e AND p.tipo = 'quincena' AND p.estado <> 'calculada' AND p.quincena BETWEEN :desde::date AND :hasta::date`, { e, desde, hasta }, c);

export async function armarLiquidacion(periodo: number, c?: Cliente): Promise<LiquidacionArmada> {
  const l = await leer(periodo, c);
  if (!l) throw new HttpError(404, 'Esa liquidación ya no existe: actualiza la lista.', 'no_encontrado');
  const qSal = quincenaDe(l.salida), anio = Number(l.salida.slice(0, 4));
  const ult = await uno<{ q: string | null }>(`SELECT to_char(max(p.quincena), 'YYYY-MM-DD') AS q FROM nomina.recibos r JOIN nomina.periodos p ON p.id = r.periodo_id
    WHERE r.empleado_id = :e AND p.tipo = 'quincena' AND p.estado <> 'calculada'`, { e: l.empleado_id }, c);
  const desde = ult?.q ? sumarQuincenas(ult.q, 1) : quincenaDe(l.ingreso);
  const pagadaSal = desde > qSal; // la quincena de la salida ya se pagó en la nómina
  const inicio = sumarAnios(l.salida, -1); // cubre el promedio del último año y la regalía del año de la salida
  const [hist, dev, { p: pq, avisos: avP }, pv, pr, saldo, aus] = await Promise.all([
    salarios(c).then((s) => s.filter((x) => x.empleado_id === l.empleado_id).map((x) => ({ desde: x.desde, monto: n(x.monto) }))),
    devengado(l.empleado_id, inicio, l.salida, c), parametrosA(qSal), paramsVac(l.salida), params(l.salida),
    saldoEmpleado(l.empleado_id, sumarDiasF(l.salida, 1), 0, c), pagadaSal ? Promise.resolve(new Map()) : ausenciasQuincena(qSal, c),
  ]);
  if (!hist.length) throw new HttpError(409, `${l.nombre} no tiene salario registrado: cárgalo en su ficha para liquidarlo.`, 'salario');
  const mapa = new Map(dev.map((d) => [d.q, n(d.monto)]));
  const divisor = pq.divisorDiario, vigente = salarioEn(hist, l.salida) ?? hist.at(-1)!.monto, diarioVig = r2(vigente / divisor);
  const v = (k: string, d: number) => pr.v(k) ?? d;
  const pl = { divisor, plazoDias: v('liquidacion_plazo_dias', 10), preaviso: [v('preaviso_3_meses', 7), v('preaviso_6_meses', 14), v('preaviso_1_anio', 28)] as [number, number, number],
    cesantia: { m3: v('cesantia_3_meses', 6), m6: v('cesantia_6_meses', 13), anio: v('cesantia_1_5_anios', 21), anio5: v('cesantia_5_anios', 23) } };
  const ant = antiguedadSalida(l.ingreso, l.salida), prom = salarioPromedio({ ingreso: l.ingreso, salida: l.salida, divisor, salarios: hist, devengado: mapa });

  // Salario pendiente: la quincena de la salida va por el motor; las anteriores sin pagar, como extras que cotizan
  const extras: ExtraSalario[] = [];
  for (let q = desde; q < qSal; q = sumarQuincenas(q, 1)) {
    const s = salarioQuincena({ quincena: q, salarioMensual: salarioEn(hist, finQuincena(q)) ?? vigente, ingreso: l.ingreso, salida: l.salida }, divisor);
    if (s.monto > 0) extras.push({ clave: 'salario_pendiente', nombre: `Salario de la ${nombreQuincena(q)}`, monto: s.monto, explica: s.explica, dias: s.dias, base: null, articulo: '' });
  }
  const tomados = saldo.periodos.reduce((t, x) => t + x.tomados, 0), vac = vacacionesPendientes(l.ingreso, l.salida, tomados, pv);
  if (vac.dias > 0) extras.push({ clave: 'vacaciones_pendientes', nombre: 'Vacaciones no disfrutadas', monto: r2(vac.dias * diarioVig), dias: vac.dias, base: diarioVig,
    explica: `${vac.explica} ${vac.dias} día(s) × ${diarioVig.toFixed(2)} (salario ÷ ${divisor}).`, articulo: 'CT arts. 177 y 182' });

  // Lo retenido en el mes: la 1.ª quincena (y la de la salida, si ya se pagó)
  const ini = `${qSal.slice(0, 8)}01`, hastaRet = pagadaSal ? qSal : sumarQuincenas(qSal, -1);
  const ret = hastaRet >= ini ? await retenidoMes(l.empleado_id, ini, hastaRet, c) : null;
  const primera: PrimeraQuincena | null = ret?.n ? { cotizable: n(ret.cotizable), gravable: n(ret.gravable), afp: n(ret.afp), sfs: n(ret.sfs), dependientes: n(ret.dependientes),
    isr: n(ret.isr), afpEmpleador: n(ret.afpEmpleador), sfsEmpleador: n(ret.sfsEmpleador), srl: n(ret.srl) } : null;
  const novs = pagadaSal ? [] : (await sel<{ id: number; concepto_id: number; clave: string | null; nombre: string; tipo: 'ingreso' | 'descuento'; cotiza_tss: boolean;
    grava_isr: boolean; base_legal: string | null; monto: string; repeticion: 'unica' | 'fija'; desde: string; hasta: string | null }>(`SELECT n.id::int, n.concepto_id::int,
      k.clave, k.nombre, k.tipo, k.cotiza_tss, k.grava_isr, k.base_legal, n.monto::text, n.repeticion, n.desde::text, n.hasta::text
    FROM nomina.novedades n JOIN nomina.conceptos k ON k.id = n.concepto_id WHERE n.empleado_id = :e AND n.deleted_at IS NULL AND n.estado = 'aprobada'
      AND n.aplicada_periodo_id IS NULL AND n.desde <= :q::date AND (n.hasta IS NULL OR n.hasta >= :q::date) ORDER BY n.id`, { e: l.empleado_id, q: qSal }, c))
    .filter((x) => novedadAplica(x, qSal)).map((x) => ({ ...x, monto: n(x.monto) }));

  // Regalía proporcional del año (si ya la cobró en la corrida de diciembre, no se repite)
  const cobro = await uno(`SELECT 1 FROM nomina.recibos r JOIN nomina.periodos p ON p.id = r.periodo_id
    WHERE r.empleado_id = :e AND p.tipo = 'regalia' AND p.anio = :anio AND p.estado <> 'calculada'`, { e: l.empleado_id, anio }, c);
  const pendientes: string[] = [];
  let regalia: { monto: number; explica: string } | null = null;
  if (cobro) pendientes.push(`La regalía ${anio} ya se pagó en su propio pago: no se repite.`);
  else {
    const topeMin = v('regalia_tope_minimos', 5);
    const calc = calcularRegalia(mesesRegalia({ anio, ingreso: l.ingreso, salida: l.salida, salarios: hist, devengado: mapa, divisor }), null, pr.minimo, topeMin);
    if (calc.monto > 0) regalia = { monto: calc.monto, explica: reciboRegalia(calc, topeMin).lineas[0]!.explica };
  }
  pendientes.push(`La bonificación de ${anio} se paga después, en su propio pago, si hubo utilidad y en proporción a los días trabajados (D6).`);

  const cuotas = await sel<{ id: number; prestamo_id: number; numero: number; monto: string; tipo: 'avance' | 'prestamo'; quincena: string }>(`SELECT k.id::int,
      k.prestamo_id::int, k.numero, (k.monto - k.cobrado)::text AS monto, p.tipo, k.quincena::text
    FROM nomina.prestamo_cuotas k JOIN nomina.prestamos p ON p.id = k.prestamo_id
    WHERE p.empleado_id = :e AND p.deleted_at IS NULL AND p.estado = 'activo' AND k.estado = 'pendiente' AND k.monto > k.cobrado
    ORDER BY k.quincena, k.prestamo_id, k.numero`, { e: l.empleado_id }, c);

  const pactado = l.pactado === null ? null : n(l.pactado);
  const x = calcularLiquidacion({
    causa: l.causa, preavisoDado: l.preaviso_dado, pactado, notaPactado: l.nota_pactado ?? '', antiguedad: ant, promedio: prom, p: pl, extras, regalia,
    cuotas: cuotas.map((k) => ({ ...k, monto: n(k.monto) })),
    quincena: { quincena: qSal, salarioMensual: pagadaSal ? 0 : vigente, ingreso: l.ingreso, salida: l.salida, dependientes: l.dep, novedades: novs, cuotas: [],
      primera, p: pagadaSal ? { ...pq, minimo: null } : pq, ausencias: aus.get(l.empleado_id) ?? [] },
  });
  const avisos = avP.filter((a) => a.bloquea || a.clave === 'parametro_por_confirmar');
  const recibos = [{ empleadoId: l.empleado_id, nombre: l.nombre, salario: vigente, usuarioId: l.usuario_id, r: x.recibo }];
  const firma = createHash('sha256').update(JSON.stringify([x.recibo.neto, x.recibo.lineas.map((y) => [y.clave, y.monto]), x.recibo.cuotasCobradas, avisos.map((a) => a.clave)])).digest('hex');
  return {
    recibos, avisos, firma, desde,
    detalle: {
      id: l.id, empleadoId: l.empleado_id, nombre: l.nombre, documento: l.documento, cargo: l.cargo, causa: l.causa, aviso: l.aviso, salida: l.salida,
      ingreso: l.ingreso, preavisoDado: l.preaviso_dado, pactado, notaPactado: l.nota_pactado, motivo: l.motivo, antiguedad: ant, promedio: prom,
      renglones: x.renglones, referencia: x.referencia, pendientes: [...x.pendientes, ...pendientes],
      plazos: { pago: sumarDiasF(l.salida, pl.plazoDias), dgt: plazoDgt(l.causa, l.aviso), dgtComunicada: l.dgt },
    },
  };
}

/** nom-8 D1 y D9: al aprobar, el empleado queda de baja; al reabrir, vuelve a activo (la salida sigue anotada). */
export async function bajaPorLiquidacion(c: Cliente, periodo: number, baja: boolean) {
  await ej(`UPDATE nomina.empleados SET estado = :estado, actualizado_en = now()
    WHERE id = (SELECT empleado_id FROM nomina.liquidaciones WHERE periodo_id = :periodo AND deleted_at IS NULL)`, { estado: baja ? 'baja' : 'activo', periodo }, c);
}
