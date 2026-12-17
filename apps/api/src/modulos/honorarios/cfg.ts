import { configHonorariosSchema, type ConfigHonorarios, type DatosCfgHonorarios } from '@ecovita/shared';
import { ej, sel } from '@/lib/pg';
import { cfgNum, recargarConfig } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { validar, type Quien } from '../nomina/comun';
import { registrarLog } from '../perfil/registro';
import { M, exigirGestionar } from './comun';
import { gestiona } from './liq-leer';

/**
 * Configuraciones › Nómina y personal › Honorarios (hon-3b2, L11): la cuenta de gasto y el concepto de la compra del
 * médico, y el día de pago sugerido (el vencimiento de la compra). Lo cambia quien gestiona los honorarios.
 */
const CLAVES = { cuenta_id: 'hon_cuenta_gasto_id', concepto_id: 'hon_concepto_id', dia_pago: 'hon_dia_pago' } as const;

async function leer(): Promise<ConfigHonorarios> {
  const [c, k, d] = await Promise.all([cfgNum(CLAVES.cuenta_id, 0, 0, 1e12), cfgNum(CLAVES.concepto_id, 0, 0, 1e12), cfgNum(CLAVES.dia_pago, 0, 0, 31)]);
  return { cuenta_id: c || null, concepto_id: k || null, dia_pago: d };
}

export async function verCfgHonorarios(q: Quien): Promise<DatosCfgHonorarios> {
  const act = `deleted_at IS NULL AND coalesce(estatus, 'activo') = 'activo'`;
  const [config, cuentas, conceptos] = await Promise.all([leer(),
    sel<{ id: number; codigo: string; nombre: string }>(`SELECT id::int, coalesce(codigo, '') AS codigo, nombre FROM contabilidad.cuentas WHERE ${act}
      AND coalesce(permite_movimiento, true) ORDER BY codigo, nombre`),
    sel<{ id: number; nombre: string }>(`SELECT id::int, nombre FROM contabilidad.conceptos WHERE ${act} AND coalesce(tipo, 'ambos') IN ('gasto', 'ambos') ORDER BY nombre`)]);
  return { config, cuentas, conceptos, editar: gestiona(q) };
}

export async function guardarCfgHonorarios(q: Quien, i: unknown, p: Peticion) {
  exigirGestionar(q);
  const d = validar(configHonorariosSchema, i), antes = await leer();
  for (const [k, clave] of Object.entries(CLAVES) as [keyof ConfigHonorarios, string][])
    await ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en, actualizado_por) VALUES (:c, :v, 'int', 'nomina', now(), :u)
      ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now(), actualizado_por = :u`, { c: clave, v: String(d[k] ?? 0), u: q.uid });
  recargarConfig();
  await registrarLog(q.uid, 'config_honorarios', M, 'Cambió la configuración de honorarios (cuenta, concepto o día de pago)', p, { antes, nuevos: d });
  return { mensaje: 'Configuración de honorarios guardada.' };
}
