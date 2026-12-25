import {
  inicialesPaciente, motivoNoConforme, motivoNoObjetarMia, nombreMesLiq, numeroLiq, produccionMedico, type ComprobantePagoLiq, type ConstanciaRetencion,
  type DetalleMiLiq, type FilaMiLiq, type ImpresionLiqHonorario, type MiEstimado, type MisConstancias, type MisLiquidaciones,
} from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { M, hoyRD } from './comun';
import { datosConstancia } from './constancia';
import { datosPagoLiq } from './liq-envio';
import { fotoLiquidacion, partesYLineas } from './liq-leer';
import { reglasYAcuerdos } from './produccion';
import { partesCobradas } from './partes';

/**
 * Portal «Mis honorarios» (hon-4b, P7 aprobada por Carlos el 17-dic-2026): el médico vinculado a su usuario ve SOLO lo
 * suyo. El médico sale siempre del usuario conectado (nunca de lo que mande la pantalla), cada liquidación se busca con
 * su médico, y de los pacientes van solo las iniciales. Imprimir queda en la bitácora estricta (SEG-7).
 */
export interface Yo { uid: number }
export interface MiMedico { id: number; nombre: string }

/** El médico vinculado al usuario conectado, o null si no tiene (la pantalla lo explica). */
export async function miMedico(uid: number): Promise<MiMedico | null> {
  return (await uno<MiMedico>(`SELECT id::int, trim(nombre || ' ' || coalesce(apellido, '')) AS nombre FROM clinico.medicos
    WHERE usuario_id = :uid AND deleted_at IS NULL LIMIT 1`, { uid })) ?? null;
}
export async function exigirMedico(uid: number): Promise<MiMedico> {
  const m = await miMedico(uid);
  if (!m) throw new HttpError(403, 'Su usuario no está vinculado a un médico: pídaselo a la administración.', 'medico');
  return m;
}

/**
 * Iniciales del paciente de cada estudio. La clave del estudio (partes.ts) es «c<cita>-i<ítem>» o, en una venta sin cita,
 * «l<línea de venta>». La cita sin ficha usa el nombre escrito en la cita.
 */
const num = (re: RegExp, claves: (string | undefined)[]) => [...new Set(claves.map((k) => Number(re.exec(k ?? '')?.[1])).filter((n) => n > 0))];
async function inicialesPorClave(claves: (string | undefined)[]): Promise<Map<string, string>> {
  const citas = num(/^c(\d+)-/, claves), lineas = num(/^l(\d+)$/, claves);
  type F = { id: number; nombre: string | null; apellido: string | null };
  const [cs, ls] = await Promise.all([
    citas.length ? sel<F>(`SELECT c.id::int, coalesce(p.nombre, c.paciente_nombre) AS nombre, coalesce(p.apellido, c.paciente_apellido) AS apellido
      FROM agenda.citas c LEFT JOIN clinico.pacientes p ON p.id = c.paciente_id WHERE c.id = ANY(:ids::bigint[])`, { ids: citas }) : [],
    lineas.length ? sel<F>(`SELECT l.id::int, p.nombre, p.apellido FROM ventas.lineas l JOIN ventas.documentos d ON d.id = l.documento_id
      LEFT JOIN clinico.pacientes p ON p.id = coalesce(d.paciente_atendido_id, d.paciente_id) WHERE l.id = ANY(:ids::bigint[])`, { ids: lineas }) : [],
  ]);
  const ini = (fs: F[]) => new Map(fs.map((f) => [f.id, inicialesPaciente(f.nombre, f.apellido)]));
  const porCita = ini(cs), porLinea = ini(ls);
  return new Map(claves.filter((k): k is string => !!k).map((k) => {
    const c = /^c(\d+)-/.exec(k)?.[1], l = /^l(\d+)$/.exec(k)?.[1];
    return [k, (c ? porCita.get(Number(c)) : l ? porLinea.get(Number(l)) : undefined) ?? '—'];
  }));
}

/** «Este mes (estimado)»: lo cobrado del día 1 a hoy con las reglas y el acuerdo vigentes; el mínimo y los ajustes van al liquidar. */
export async function miEstimado(q: Yo): Promise<MiEstimado> {
  const hoy = hoyRD(), mes = hoy.slice(0, 7), desde = `${mes}-01`;
  const m = await miMedico(q.uid);
  if (!m) return { medico: null, mes, desde, hasta: hoy, filas: [], total: { base: 0, honorario: 0, estudios: 0 } };
  const [partes, ra] = await Promise.all([partesCobradas(desde, hoy, m.id), reglasYAcuerdos(desde, hoy)]);
  const p = produccionMedico({ medico_id: m.id, nombre: m.nombre, especialidad_id: ra.medicos.find((x) => x.id === m.id)?.especialidad_id ?? null, estudios: partes }, ra);
  const ini = await inicialesPorClave(p.filas.map((f) => f.clave));
  return {
    medico: m.nombre, mes, desde, hasta: hoy,
    filas: p.filas.map((f) => ({ id: f.id, fecha: f.fecha, servicio: f.servicio, paciente: ini.get(f.clave ?? '') ?? '—', origen: f.origen ?? 'paciente',
      ars: f.ars ?? null, base: f.base, insumos: f.descontado, honorario: f.actual, motivo: f.motivo, excluida: f.excluida ?? null })),
    total: { base: p.paciente + p.ars, honorario: p.honorario, estudios: p.estudios },
  };
}

const COLS = `l.id::int, to_char(l.mes, 'YYYY-MM') AS mes, l.estado, l.bruto::float8 AS bruto, l.retencion::float8 AS retencion, l.neto::float8 AS neto,
  coalesce((SELECT f.pagado FROM compras.facturas f WHERE f.id = l.compra_id), 0)::float8 AS pagado, l.ncf,
  to_char(l.conforme_en AT TIME ZONE 'America/Santo_Domingo', 'DD/MM/YYYY') AS conforme_en,
  (SELECT count(*)::int FROM nomina.honorario_liq_lineas x WHERE x.liquidacion_id = l.id AND x.por_medico AND x.estado = 'pendiente'
    AND x.deleted_at IS NULL) AS mias_pendientes`;

export async function misLiquidaciones(q: Yo): Promise<MisLiquidaciones> {
  const m = await miMedico(q.uid);
  if (!m) return { medico: null, filas: [] };
  const filas = await sel<Omit<FilaMiLiq, 'numero'>>(`SELECT ${COLS} FROM nomina.honorario_liquidaciones l
    WHERE l.medico_id = :m AND l.deleted_at IS NULL AND l.estado <> 'borrador' ORDER BY l.mes DESC, l.id DESC LIMIT 60`, { m: m.id });
  return { medico: m.nombre, filas: filas.map((f) => ({ ...f, numero: numeroLiq(f.id) })) };
}

/** Una liquidación del médico conectado; otra cualquiera responde «no existe» (no se revela si es de otro). */
async function miLiq(q: Yo, id: number) {
  const m = await exigirMedico(q.uid);
  const f = await uno<Omit<FilaMiLiq, 'numero'>>(`SELECT ${COLS} FROM nomina.honorario_liquidaciones l
    WHERE l.id = :id AND l.medico_id = :m AND l.deleted_at IS NULL AND l.estado <> 'borrador'`, { id, m: m.id });
  if (!f) throw new HttpError(404, 'Esa liquidación no existe.', 'no_encontrado');
  return { m, f: { ...f, numero: numeroLiq(f.id) } };
}

export async function miLiquidacion(q: Yo, id: number): Promise<DetalleMiLiq> {
  const { m, f } = await miLiq(q, id);
  const [foto, { partes, lineas }] = await Promise.all([fotoLiquidacion(id), partesYLineas(id)]);
  const extra = await sel<{ id: number; parte_id: number | null }>(`SELECT id::int, parte_id::int FROM nomina.honorario_liq_lineas
    WHERE liquidacion_id = :id AND deleted_at IS NULL`, { id });
  const parteDe = new Map(extra.map((x) => [x.id, x.parte_id]));
  const claves = await sel<{ id: number; clave: string }>(`SELECT id::int, clave FROM nomina.honorario_liq_partes WHERE liquidacion_id = :id`, { id });
  const ini = await inicialesPorClave(claves.map((x) => x.clave));
  const claveDe = new Map(claves.map((x) => [x.id, x.clave]));
  return {
    ...f, medico: m.nombre, persona: foto.persona, produccion: foto.produccion, ajustes_previos: foto.ajustes_previos, minimo: foto.minimo, complemento: foto.complemento,
    manuales: foto.manuales, retencion_pct: foto.retencion_pct,
    partes: partes.map((x) => ({ ...x, paciente: ini.get(claveDe.get(x.id) ?? '') ?? '—' })),
    lineas: lineas.map((x) => ({ ...x, por_medico: !!x.por_medico, parte_id: parteDe.get(x.id) ?? null, por: x.por_medico ? 'Usted' : x.por })),
    no_objetar: motivoNoObjetarMia(f.estado), no_conforme: motivoNoConforme(f), con_pago: f.pagado > 0,
  };
}

/** El PDF de su liquidación (la misma foto que imprime la administración). */
export async function imprimirMiLiquidacion(q: Yo, id: number, p: Peticion): Promise<ImpresionLiqHonorario> {
  const { m, f } = await miLiq(q, id);
  const d = await fotoLiquidacion(id);
  await registrarLog(q.uid, 'exportar_mi_liquidacion', M, `${m.nombre} imprimió su liquidación ${f.numero} (${nombreMesLiq(f.mes)})`, p,
    { referencia: id, estricto: true });
  return d;
}

export async function imprimirMiPago(q: Yo, id: number, p: Peticion): Promise<ComprobantePagoLiq> {
  const { m, f } = await miLiq(q, id);
  const d = await datosPagoLiq(id);
  if (!d.pagos.length) throw new HttpError(409, 'Todavía no tiene pagos: el comprobante sale después del primer pago.', 'pagos');
  await registrarLog(q.uid, 'exportar_mi_pago', M, `${m.nombre} imprimió el comprobante de pago de ${f.numero}`, p, { referencia: id, estricto: true });
  return d;
}

export async function misConstancias(q: Yo): Promise<MisConstancias> {
  const m = await miMedico(q.uid);
  if (!m) return { medico: null, anios: [] };
  const anios = await sel<MisConstancias['anios'][number]>(`SELECT extract(year FROM p.primero)::int AS anio, count(*)::int AS liquidaciones,
      sum(l.retencion)::float8 AS retencion FROM nomina.honorario_liquidaciones l
    JOIN LATERAL (SELECT min(fecha) AS primero FROM compras.pagos WHERE factura_id = l.compra_id AND NOT anulado) p ON true
    WHERE l.medico_id = :m AND l.deleted_at IS NULL AND l.estado <> 'anulada' AND p.primero IS NOT NULL GROUP BY 1 ORDER BY 1 DESC`, { m: m.id });
  return { medico: m.nombre, anios };
}

export async function imprimirMiConstancia(q: Yo, anio: number, p: Peticion): Promise<ConstanciaRetencion> {
  const m = await exigirMedico(q.uid);
  if (!Number.isInteger(anio) || anio < 2020 || anio > 2100) throw new HttpError(400, 'Elija el año.', 'anio');
  // Sin firma de un usuario de la clínica: la emite «Administración» (datosConstancia con uid 0)
  const d = await datosConstancia(m.id, anio, 0);
  if (!d.filas.length) throw new HttpError(409, `No tiene liquidaciones pagadas en ${anio}.`, 'vacio');
  await registrarLog(q.uid, 'exportar_mi_constancia', M, `${m.nombre} imprimió su constancia de retención ${anio}`, p, { referencia: m.id, estricto: true });
  return d;
}
