import { ECO_IA_TOPES, ajustesIaEcoSchema, esSuperAdmin, proveedorIa, type AjustesIaEco, type PanelIaEco } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, tx, uno } from '@/lib/pg';
import { cfgBool, cfgNum, cfgTexto, recargarConfig } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import type { Quien } from '../agenda/comun';
import { configIa, type ConfigIa } from '../evaluaciones/ia';
import { registrarLog } from '../perfil/registro';
import { BUSCAN, costoTipico } from './ia-precio';

/** eco-7 · Los ajustes de la IA de pago de Eco. El proveedor y la clave son los de Configuraciones › IA y APIs. */
const { mes, dia } = ECO_IA_TOPES;
export const INICIO_MES = `(date_trunc('month', now() AT TIME ZONE 'America/Santo_Domingo') AT TIME ZONE 'America/Santo_Domingo')`;
export const INICIO_DIA = `(date_trunc('day', now() AT TIME ZONE 'America/Santo_Domingo') AT TIME ZONE 'America/Santo_Domingo')`;

export async function ajustesIa(): Promise<{ a: AjustesIaEco; c: ConfigIa }> {
  const [activa, tope_mes, tope_dia, modelo, internet, imagenes, sola, c] = await Promise.all([
    cfgBool('eco_ia_activa', false), cfgNum('eco_ia_tope_mes', mes.def, mes.min, mes.max), cfgNum('eco_ia_tope_dia', dia.def, dia.min, dia.max), cfgTexto('eco_ia_modelo', ''),
    cfgBool('eco_ia_internet', true), cfgBool('eco_ia_imagenes', true), cfgBool('eco_ia_sola', true), configIa()]);
  // Un modelo guardado para otro proveedor no sirve con el de ahora
  const propio = proveedorIa(c.proveedor).sugeridos.includes(modelo) ? modelo : '';
  return { a: { activa, tope_mes, tope_dia, modelo: propio, internet, imagenes, sola }, c: { ...c, modelo: propio || c.modelo } };
}

export async function leerIa(): Promise<PanelIaEco> {
  const [{ a, c }, general, u] = await Promise.all([ajustesIa(), configIa(), uno<Record<string, unknown>>(`SELECT count(*) FILTER (WHERE estado = 'hecho' AND imagenes = 0) AS preguntas,
      count(*) FILTER (WHERE estado = 'hecho' AND imagenes > 0) AS imagenes,
      coalesce(sum(costo_usd), 0) AS gastado, count(DISTINCT usuario_id) FILTER (WHERE estado = 'hecho') AS personas FROM sistema.eco_ia_uso WHERE creado_en >= ${INICIO_MES}`)]);
  const p = proveedorIa(c.proveedor), im = await (await import('./ia-imagen')).pintor(c.proveedor);
  return { ...a, busca: BUSCAN.has(c.proveedor), imagen: im ? { proveedor: im.nombre, costo: im.costo } : null, proveedor: p.t, con_clave: !!c.clave, modelo_general: general.modelo, modelos: [...new Set([general.modelo, ...p.sugeridos])].map((id) => ({ id, costo: costoTipico(id) })),
    uso: { preguntas: Number(u?.preguntas ?? 0), gastado: Number(u?.gastado ?? 0), personas: Number(u?.personas ?? 0), imagenes: Number(u?.imagenes ?? 0) } };
}

export async function guardarIa(q: Quien, cuerpo: unknown, p: Peticion) {
  if (!esSuperAdmin(q.claims.rol)) throw new HttpError(403, 'Solo el superadministrador puede cambiar la IA de pago.', 'sin_permiso');
  const i = ajustesIaEcoSchema.parse(cuerpo), antes = await ajustesIa(), prov = proveedorIa(antes.c.proveedor);
  if (i.activa && !antes.c.clave) throw new HttpError(422, `Falta la clave de ${prov.t}. Ponla en Configuraciones › IA y APIs y vuelve a encenderla.`, 'activa');
  if (i.modelo && !prov.sugeridos.includes(i.modelo)) throw new HttpError(422, 'Elige un modelo de la lista.', 'modelo');
  const v: Record<string, string> = { eco_ia_activa: i.activa ? '1' : '0', eco_ia_tope_mes: String(i.tope_mes), eco_ia_tope_dia: String(i.tope_dia), eco_ia_modelo: i.modelo,
    eco_ia_internet: i.internet ? '1' : '0', eco_ia_imagenes: i.imagenes ? '1' : '0', eco_ia_sola: i.sola ? '1' : '0' };
  await tx(async (t) => {
    for (const [k, x] of Object.entries(v)) await ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en) VALUES (:k, :x, 'string', 'eco', now())
      ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now()`, { k, x }, t);
  });
  recargarConfig();
  await registrarLog(q.uid, 'editar', 'configuracion', `Eco: IA de pago ${i.activa ? `encendida, hasta US$${i.tope_mes} al mes` : 'apagada'}`, p, { antes: { ...antes.a }, nuevos: { ...i } });
  return { ok: true, mensaje: i.activa ? 'Guardado. La IA de pago está encendida.' : 'Guardado. La IA de pago está apagada.' };
}
