import { AJUSTES_AVISO_INICIALES, ajustesAvisoSchema, type AjustesAviso } from '@ecovita/shared';
import { ej, tx } from '@/lib/pg';
import { cfgBool, cfgNum, cfgTexto, recargarConfig } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { err, log, type Quien } from './comun';

/**
 * Ajustes de los avisos: hora del cierre, resumen de los lunes, umbrales de «fuera de lo normal» y horario de la clínica.
 * Se guardan en sistema.configuracion con las claves avisos_* que leen eventos.ts, eventos-seguridad.ts y cierre-enviar.ts.
 */
const D = AJUSTES_AVISO_INICIALES;

export async function leerAjustes(): Promise<AjustesAviso> {
  return {
    cierre_hora: (await cfgTexto('avisos_cierre_hora', D.cierre_hora)).slice(0, 5) || D.cierre_hora,
    resumen_semanal: await cfgBool('avisos_resumen_semanal', D.resumen_semanal),
    umbral_efectivo: await cfgNum('avisos_umbral_efectivo', D.umbral_efectivo, 0, 10_000_000),
    umbral_descuento: await cfgNum('avisos_umbral_descuento', D.umbral_descuento, 0, 100),
    horario_desde: (await cfgTexto('avisos_horario_desde', D.horario_desde)).slice(0, 5) || D.horario_desde,
    horario_hasta: (await cfgTexto('avisos_horario_hasta', D.horario_hasta)).slice(0, 5) || D.horario_hasta,
  };
}

export async function guardarAjustes(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const r = ajustesAvisoSchema.safeParse(i);
  if (!r.success) throw err(r.error.issues[0]?.message ?? 'Datos no válidos.');
  const a = r.data;
  const filas: [string, string, string][] = [
    ['avisos_cierre_hora', a.cierre_hora, 'string'], ['avisos_resumen_semanal', a.resumen_semanal ? '1' : '0', 'bool'],
    ['avisos_umbral_efectivo', String(a.umbral_efectivo), 'int'], ['avisos_umbral_descuento', String(a.umbral_descuento), 'int'],
    ['avisos_horario_desde', a.horario_desde, 'string'], ['avisos_horario_hasta', a.horario_hasta, 'string'],
  ];
  await tx(async (c) => {
    for (const [k, v, t] of filas) await ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en, actualizado_por) VALUES (:k, :v, :t, 'avisos', now(), :u)
      ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, tipo = excluded.tipo, actualizado_en = now(), actualizado_por = :u`, { k, v, t, u: q.uid }, c);
  });
  recargarConfig();
  await log(q, 'avisos_ajustes', `Ajustes de avisos: cierre ${a.cierre_hora}${a.resumen_semanal ? ' y resumen los lunes' : ''}, efectivo desde RD$ ${a.umbral_efectivo}, descuento desde ${a.umbral_descuento} %, horario ${a.horario_desde}–${a.horario_hasta}`, p);
  return { ok: true, ajustes: await leerAjustes() };
}
