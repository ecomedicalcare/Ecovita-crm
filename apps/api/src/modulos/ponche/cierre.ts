import {
  finQuincena, horas, nombreQuincena, quincenaDe, reabrirAsistenciaSchema, sumarDias,
  type CierreAsistencia, type CierreFila, type ConfigPonche,
} from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { puede, validar, type Quien } from '../nomina/comun';
import { candadoQuincenas } from '../nomina/quincenas-escribir';
import { ahoraRD, exigirPonche } from './comun';
import { asistencia, cierreDe, frenos, rangoCierre, tope, ultimoCierre, type Persona } from './cierre-datos';

/**
 * Ponche › Cierre (pon-4a, A9): la asistencia de la quincena por persona, cerrarla (cierre-escribir.ts) y reabrirla.
 * Lo ve quien ve Nómina, sin salarios ni montos: solo horas y días. Cierra y reabre quien gestiona el ponche.
 */
const M = 'nomina';
const QUINCENA = /^\d{4}-\d{2}-(01|16)$/;

export function filaDe(p: Persona, cfg: ConfigPonche): CierreFila {
  const r = p.r;
  return {
    empleado_id: p.empleado_id, nombre: p.nombre, trabajados: r.trabajados, tardanzas: r.tardanzas, tarde_min: r.tarde_min,
    faltas: r.faltas.length, incompletas: r.incompletas, extra1_h: horas(r.extra1_min), extra2_h: horas(r.extra2_min),
    nocturno_h: horas(r.nocturno_min), especial_h: horas(r.especial_min), ajustes: p.ajustes, sin_revisar: p.sin_revisar,
    trimestre_h: Math.round((p.trimestre_h + (r.extra1_min + r.extra2_min) / 60) * 100) / 100, tope: tope(p, cfg.tope_trimestre),
    sin_salario: p.salario == null,
  };
}

/** A9: también frena si alguien con algo que pagar o descontar no tiene salario registrado. */
export function frenosCierre(personas: Persona[]): string[] {
  const sinSalario = personas.filter((p) => p.salario == null && (p.r.faltas.length || p.r.extra1_min || p.r.extra2_min || p.r.nocturno_min || p.r.especial_min || p.r.tarde_min))
    .map((p) => `${p.nombre}: no tiene salario registrado (se necesita para el valor de la hora).`);
  return [...frenos(personas), ...sinSalario];
}

/** Si la quincena ya se aprobó en Nómina, la asistencia no se cierra ni se reabre. */
export async function quincenaAprobada(q: string, c?: Cliente) {
  const r = await uno<{ estado: string }>(`SELECT estado FROM nomina.periodos WHERE tipo = 'quincena' AND quincena = :q::date`, { q }, c);
  return !!r && r.estado !== 'calculada';
}

export async function verCierre(q: Quien, s: URLSearchParams): Promise<CierreAsistencia> {
  const quincena = QUINCENA.test(s.get('quincena') ?? '') ? s.get('quincena')! : quincenaDe(sumarDias(ahoraRD().fecha, -1));
  const editar = puede(q, 'puede_gestionar_ponche');
  const [cierre, ultimo, cfg] = await Promise.all([cierreDe(quincena), ultimoCierre(), uno<{ descontar_tardanzas: boolean; tope_trimestre: number }>(
    `SELECT descontar_tardanzas, tope_trimestre FROM nomina.ponche_config WHERE id = 1`)]);
  const base = { quincena, descontar_tardanzas: cfg?.descontar_tardanzas ?? false, tope_trimestre: cfg?.tope_trimestre ?? 80, editar };
  if (cierre) {
    const [cuenta, aprobada, resumen] = await Promise.all([
      uno<{ n: number; a: number }>(`SELECT (SELECT count(*)::int FROM nomina.novedades WHERE cierre_asistencia_id = :id AND deleted_at IS NULL) AS n,
        (SELECT count(*)::int FROM nomina.ausencias WHERE cierre_asistencia_id = :id AND deleted_at IS NULL) AS a`, { id: cierre.id }),
      quincenaAprobada(quincena),
      uno<{ resumen: CierreFila[] }>(`SELECT resumen FROM nomina.asistencia_cierres WHERE id = :id`, { id: cierre.id }),
    ]);
    return {
      ...base, desde: cierre.desde, hasta: cierre.hasta, estado: 'cerrada', filas: resumen?.resumen ?? [], frenos: [],
      cierre: { id: cierre.id, cerrado_por: cierre.cerrado_por, cerrado_en: cierre.cerrado_en, novedades: cuenta?.n ?? 0, ausencias: cuenta?.a ?? 0 },
      reabrir: editar && ultimo?.id === cierre.id && !aprobada,
    };
  }
  const rango = await rangoCierre(quincena);
  const pedido = s.get('hasta') ?? '';
  const hasta = /^\d{4}-\d{2}-\d{2}$/.test(pedido) && pedido >= rango.desde && pedido <= rango.hasta ? pedido : rango.hasta;
  if (hasta < rango.desde) return { ...base, desde: rango.desde, hasta: finQuincena(quincena), estado: 'abierta', cierre: null, filas: [], frenos: ['Esta quincena todavía no tiene días para cerrar.'], reabrir: false };
  const { personas, config } = await asistencia(rango.desde, hasta);
  const fr = frenosCierre(personas);
  if (await quincenaAprobada(quincena)) fr.unshift(`La ${nombreQuincena(quincena)} ya está aprobada en Nómina.`);
  return { ...base, desde: rango.desde, hasta, estado: 'abierta', cierre: null, filas: personas.map((p) => filaDe(p, config)), frenos: fr, reabrir: false };
}

export async function reabrirAsistencia(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirPonche(q);
  const d = validar(reabrirAsistenciaSchema, i);
  const r = await tx(async (c) => {
    await candadoQuincenas(c);
    const ci = await uno<{ id: number; quincena: string }>(`SELECT id::int, to_char(quincena, 'YYYY-MM-DD') AS quincena FROM nomina.asistencia_cierres
      WHERE id = :id AND estado = 'cerrada' FOR UPDATE`, { id: d.id }, c);
    if (!ci) throw new HttpError(404, 'Ese cierre no existe o ya se reabrió.', 'no_encontrado');
    if ((await ultimoCierre(c))?.id !== ci.id) throw new HttpError(409, 'Reabre primero el cierre más reciente.', 'orden');
    if (await quincenaAprobada(ci.quincena, c)) throw new HttpError(409, `La ${nombreQuincena(ci.quincena)} ya está aprobada en Nómina: reábrela allí primero.`, 'aprobada');
    // Solo se quita lo que aún no se aprobó; lo aprobado queda y el próximo cierre lo descuenta (no se paga dos veces)
    const n = await ej(`UPDATE nomina.novedades SET deleted_at = now(), deleted_by = :u WHERE cierre_asistencia_id = :id AND estado = 'pendiente' AND deleted_at IS NULL`, { id: ci.id, u: q.uid }, c);
    const a = await ej(`UPDATE nomina.ausencias SET deleted_at = now(), deleted_by = :u WHERE cierre_asistencia_id = :id AND estado = 'pendiente' AND deleted_at IS NULL`, { id: ci.id, u: q.uid }, c);
    await ej(`UPDATE nomina.asistencia_cierres SET estado = 'reabierta', reabierto_por = :u, reabierto_en = now(), motivo = :m WHERE id = :id`, { id: ci.id, u: q.uid, m: d.motivo }, c);
    return { ...ci, quitadas: n + a };
  });
  await registrarLog(q.uid, 'reabrir_asistencia', M, `Reabrió la asistencia de la ${nombreQuincena(r.quincena)}: ${d.motivo}`, p, { referencia: r.id });
  return { mensaje: `Asistencia reabierta. Se quitaron ${r.quitadas} ${r.quitadas === 1 ? 'propuesta pendiente' : 'propuestas pendientes'}.` };
}
