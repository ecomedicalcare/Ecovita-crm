import { ajustarRecorridoSchema, esSuperAdmin, generalRecorridosSchema, sanearRecorridos, type AjustesRecorridos } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej } from '@/lib/pg';
import { cfgTexto, recargarConfig } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import type { Quien } from '../agenda/comun';
import { registrarLog } from '../perfil/registro';

/** eco-11 · Los ajustes de los recorridos (solo superadministrador; cada cambio a la bitácora). */
const AJUSTES = 'eco_recorridos';

export async function ajustesRecorridos(): Promise<AjustesRecorridos> {
  let guardado: unknown = null;
  try { guardado = JSON.parse(await cfgTexto(AJUSTES, 'null')); } catch { /* ajustes dañados: los de fábrica */ }
  return sanearRecorridos(guardado);
}

export const soloSuper = (q: Quien) => { if (!esSuperAdmin(q.claims.rol)) throw new HttpError(403, 'Solo el superadministrador puede cambiar esto.', 'sin_permiso'); };

async function guardar(q: Quien, a: AjustesRecorridos, que: string, cambio: { antes: Record<string, unknown>; nuevos: Record<string, unknown> }, p: Peticion) {
  await ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en) VALUES (:k, :x, 'string', 'eco', now())
    ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now()`, { k: AJUSTES, x: JSON.stringify(a) });
  recargarConfig();
  await registrarLog(q.uid, 'editar', 'configuracion', que, p, cambio);
}

export async function guardarGeneral(q: Quien, cuerpo: unknown, p: Peticion) {
  soloSuper(q);
  const x = generalRecorridosSchema.parse(cuerpo), a = await ajustesRecorridos();
  await guardar(q, { ...a, ...x }, 'Eco: bienvenida y recorridos', { antes: { bienvenida: a.bienvenida, narrar: a.narrar, sugerir: a.sugerir }, nuevos: { ...x } }, p);
  return { ok: true, mensaje: 'Guardado.' };
}

export async function guardarRecorrido(q: Quien, cuerpo: unknown, p: Peticion) {
  soloSuper(q);
  const { clave: k, encendido, obligatorio, textos } = ajustarRecorridoSchema.parse(cuerpo), a = await ajustesRecorridos();
  const n = sanearRecorridos({ ...a, apagados: [...a.apagados.filter((x) => x !== k), ...(encendido ? [] : [k])], obligatorios: { ...a.obligatorios, [k]: obligatorio }, textos: { ...a.textos, [k]: textos } });
  const de = (x: AjustesRecorridos) => ({ encendido: !x.apagados.includes(k), obligatorio: x.obligatorios[k] ?? [], textos: x.textos[k] ?? {} });
  await guardar(q, n, `Eco: recorrido «${k}»`, { antes: de(a), nuevos: de(n) }, p);
  return { ok: true, mensaje: 'Recorrido guardado.' };
}
