import {
  mesAnterior, motivoNoAprobarLiq, motivoNoPagarLiq, nombreMesLiq, numeroLiq, type DatosLiqHonorarios, type DetalleLiqHonorario, type FilaLiqHonorario,
  type LineaLiqHonorario, type ParteLiquidada,
} from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { sel, uno, type Cliente } from '@/lib/pg';
import type { ImpresionLiqHonorario } from '@ecovita/shared';
import { cfgTexto } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { puede, type Quien } from '../nomina/comun';
import { registrarLog } from '../perfil/registro';
import { M, hoyRD } from './comun';
import { tasaRetencion } from './liq-calcular';
import { compraDeLiq } from './liq-compra';

/** Liquidaciones de honorarios (hon-3a): las ve quien ve los honorarios (H11); calcular y corregir es de quien los gestiona. */
const QUIEN = (col: string) => `(SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = ${col})`;
const COLS = `l.id::int, l.medico_id::int, trim(m.nombre || ' ' || coalesce(m.apellido, '')) AS medico, to_char(l.mes, 'YYYY-MM') AS mes,
  to_char(l.hasta, 'YYYY-MM-DD') AS hasta, l.estado, l.persona, l.rnc, l.emite_comprobante, l.produccion::float8 AS produccion,
  l.ajustes_previos::float8 AS ajustes_previos, l.minimo::float8 AS minimo, l.complemento::float8 AS complemento, l.manuales::float8 AS manuales,
  l.bruto::float8 AS bruto, l.retencion_pct::float8 AS retencion_pct, l.retencion::float8 AS retencion, l.neto::float8 AS neto, l.calculada_por::int,
  (SELECT count(*)::int FROM nomina.honorario_liq_lineas x WHERE x.liquidacion_id = l.id AND x.tipo = 'objecion' AND x.estado = 'pendiente'
    AND x.deleted_at IS NULL) AS objeciones, l.ncf, l.ncf_origen, l.compra_id::int,
  coalesce((SELECT f.pagado FROM compras.facturas f WHERE f.id = l.compra_id), 0)::float8 AS pagado, l.conforme_en IS NOT NULL AS conforme`;
const DESDE = `FROM nomina.honorario_liquidaciones l JOIN clinico.medicos m ON m.id = l.medico_id`;
const conNumero = <T extends { id: number }>(f: T) => ({ ...f, numero: numeroLiq(f.id) });
export const gestiona = (q: Quien) => puede(q, 'puede_gestionar_honorarios');
export const aprueba = (q: Quien) => puede(q, 'puede_aprobar_nomina');
export const paga = (q: Quien) => puede(q, 'puede_pagar_nomina');

export async function listarLiquidaciones(q: Quien, s: URLSearchParams): Promise<DatosLiqHonorarios> {
  const hoy = hoyRD(), pedido = s.get('mes') ?? '', mes = /^\d{4}-(?:0[1-9]|1[0-2])$/.test(pedido) ? pedido : mesAnterior(hoy);
  const filas = await sel<Omit<FilaLiqHonorario, 'numero'>>(`SELECT ${COLS} ${DESDE} WHERE l.mes = :d::date AND l.deleted_at IS NULL
    ORDER BY l.estado = 'anulada', l.bruto DESC, m.nombre`, { d: `${mes}-01` });
  return { mes, hoy, filas: filas.map(conNumero), gestiona: gestiona(q), aprueba: aprueba(q) };
}

export async function leerLiquidacion(id: number, c?: Cliente): Promise<FilaLiqHonorario & { calculo: string; aprobacion: string | null; anulacion: string | null }> {
  const f = await uno<Omit<FilaLiqHonorario, 'numero'> & { calculo: string; aprobacion: string | null; anulacion: string | null }>(`SELECT ${COLS},
      coalesce(${QUIEN('l.calculada_por')}, '—') || ' · ' || to_char(l.calculada_en AT TIME ZONE 'America/Santo_Domingo', 'DD/MM/YYYY HH24:MI') AS calculo,
      CASE WHEN l.aprobada_en IS NOT NULL THEN ${QUIEN('l.aprobada_por')} || ' · ' || to_char(l.aprobada_en AT TIME ZONE 'America/Santo_Domingo', 'DD/MM/YYYY HH24:MI') END AS aprobacion,
      CASE WHEN l.anulada_en IS NOT NULL THEN ${QUIEN('l.anulada_por')} || ' · ' || coalesce(l.motivo_anulacion, '') END AS anulacion
    ${DESDE} WHERE l.id = :id AND l.deleted_at IS NULL`, { id }, c);
  if (!f) throw new HttpError(404, 'Esa liquidación no existe.', 'no_encontrado');
  return conNumero(f);
}

/** Las partes congeladas y las líneas (ajustes y objeciones) de una liquidación. */
export async function partesYLineas(id: number, c?: Cliente) {
  const [partes, lineas] = await Promise.all([
    sel<ParteLiquidada>(`SELECT id::int, parte, to_char(fecha, 'YYYY-MM-DD') AS fecha, servicio, origen, ars, base::float8 AS base, insumos::float8 AS insumos,
      honorario::float8 AS honorario, motivo, ajuste, excluida FROM nomina.honorario_liq_partes WHERE liquidacion_id = :id ORDER BY ajuste, fecha, id`, { id }, c),
    sel<LineaLiqHonorario>(`SELECT x.id::int, x.tipo, x.monto::float8 AS monto, x.motivo, x.estudio, x.estado, x.resolucion, x.objecion_id::int, x.por_medico,
      to_char(x.creado_en AT TIME ZONE 'America/Santo_Domingo', 'DD/MM/YYYY') AS creado, coalesce(${QUIEN('x.creado_por')}, '—') AS por
      FROM nomina.honorario_liq_lineas x WHERE x.liquidacion_id = :id AND x.deleted_at IS NULL ORDER BY x.tipo DESC, x.id`, { id }, c),
  ]);
  return { partes, lineas };
}

export async function verLiquidacion(q: Quien, id: number): Promise<DetalleLiqHonorario> {
  const f = await leerLiquidacion(id);
  const { partes, lineas } = await partesYLineas(id);
  const compra = await compraDeLiq(undefined, f.compra_id);
  // L8: la tasa de hoy, para avisar antes de pagar si cambió (solo persona física y antes del primer pago)
  const tasa_hoy = f.persona === 'fisica' && ['calculada', 'aprobada'].includes(f.estado) ? await tasaRetencion(hoyRD()).catch(() => null) : null;
  return { ...f, partes, lineas, no_aprueba: motivoNoAprobarLiq(f, q.uid, aprueba(q)), gestiona: gestiona(q), aprueba: aprueba(q), paga: paga(q), compra,
    no_paga: motivoNoPagarLiq({ estado: f.estado, compra }, paga(q)), tasa_hoy };
}

/** Los datos de la clínica para los impresos. */
export async function clinicaDoc(): Promise<ImpresionLiqHonorario['clinica']> {
  const [nombre = '', rnc = '', direccion = '', telefono = '', logo = ''] = await Promise.all(
    ['clinic_name', 'clinic_rnc', 'clinic_address', 'clinic_phone', 'clinic_logo_path'].map((k) => cfgTexto(k, '')));
  return { nombre: nombre || 'Clínica', rnc, direccion, telefono, logo: logo || null };
}

/** La foto de la liquidación para imprimirla o mandarla al médico (sin lo que depende de quien mira). */
export async function fotoLiquidacion(id: number, c?: Cliente): Promise<ImpresionLiqHonorario> {
  const f = await leerLiquidacion(id, c);
  return { ...f, ...(await partesYLineas(id, c)), no_aprueba: null, gestiona: false, aprueba: false, paga: false, compra: null, no_paga: null, tasa_hoy: null, clinica: await clinicaDoc() };
}

/** L12: lo que lleva el PDF de la liquidación. Tiene cifras sensibles: queda en la bitácora o no sale (SEG-7). */
export async function imprimirLiquidacion(q: Quien, id: number, p: Peticion): Promise<ImpresionLiqHonorario> {
  const d = await fotoLiquidacion(id);
  await registrarLog(q.uid, 'exportar_liquidacion_honorarios', M, `Liquidación ${d.numero} de ${d.medico}, ${nombreMesLiq(d.mes)}`, p,
    { referencia: id, estricto: true });
  return d;
}
