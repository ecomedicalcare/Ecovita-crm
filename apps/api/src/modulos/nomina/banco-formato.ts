import { FORMATOS_FABRICA, configBancoSchema, type ConfigBancoNomina } from '@ecovita/shared';
import { ej } from '@/lib/pg';
import { cfgTexto, recargarConfig } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { exigir, puede, validar, type Quien } from './comun';

/**
 * Banco de la nómina de cada centro (nom-6, Carlos 15-dic-2026): cuál de los formatos de fábrica usa (Banreservas,
 * Popular, BHD León) o el suyo propio, y la cuenta de la empresa que se debita. Se guarda en la configuración del centro.
 */
const CLAVE = 'nom_banco_config';

/** La configuración guardada, o null si el centro todavía no eligió su banco. */
export async function configBanco(): Promise<ConfigBancoNomina | null> {
  const t = await cfgTexto(CLAVE, '');
  if (!t) return null;
  try {
    const r = configBancoSchema.safeParse(JSON.parse(t));
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}

export async function verConfigBanco(q: Quien) {
  return { config: await configBanco(), fabrica: FORMATOS_FABRICA, editar: puede(q, 'puede_pagar_nomina') };
}

export async function guardarConfigBanco(q: Quien, i: unknown, p: Peticion) {
  exigir(q, 'puede_pagar_nomina', 'Solo quien paga la nómina puede elegir el banco.');
  const d = validar(configBancoSchema, i);
  const antes = await configBanco();
  await ej(
    `INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en, actualizado_por)
    VALUES (:c, :v, 'string', 'nomina', now(), :u) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now(), actualizado_por = :u`,
    { c: CLAVE, v: JSON.stringify(d), u: q.uid },
  );
  recargarConfig();
  await registrarLog(
    q.uid,
    'banco_nomina',
    'nomina',
    `Banco de la nómina: ${d.banco === 'propio' ? `formato propio «${d.propio?.nombre}»` : d.banco}`,
    p,
    { antes, nuevos: d },
  );
  return { mensaje: 'Banco de la nómina guardado.' };
}
