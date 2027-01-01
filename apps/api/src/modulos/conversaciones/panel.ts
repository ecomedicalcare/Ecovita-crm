import { ETIQUETAS_CHAT_DEF, ajustesBandejaSchema, esSuperAdmin, type AjustesBandeja, type PanelBandeja } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, uno } from '@/lib/pg';
import { cfgTexto, recargarConfig } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import type { Quien } from '../agenda/comun';
import { configIa } from '../evaluaciones/ia';
import { INICIO_MES, topeMes } from '../ia/uso';
import { registrarLog } from '../perfil/registro';

/** Ronda 3 · Lo que la clínica decide de la bandeja. Sugerir y resumir nacen apagados: mandan los mensajes (con los nombres tapados) a la IA. */
const CLAVE = 'chat_bandeja';
export const BANDEJA_DEF: AjustesBandeja = { limite: 30, etiquetas: [...ETIQUETAS_CHAT_DEF], sugerir: false, resumir: false };
export async function ajustesBandeja(): Promise<AjustesBandeja> {
  try {
    const v = ajustesBandejaSchema.safeParse({ ...BANDEJA_DEF, ...(JSON.parse(await cfgTexto(CLAVE, '{}')) as object | null) });
    return v.success ? v.data : BANDEJA_DEF;
  } catch { return BANDEJA_DEF; }
}
/** Lo que se ofrece en la conversación: encendido y con una IA que tenga clave. */
export async function iaBandeja(): Promise<{ sugerir: boolean; resumir: boolean }> {
  const a = await ajustesBandeja(), hay = (a.sugerir || a.resumir) && !!(await configIa()).clave;
  return { sugerir: a.sugerir && hay, resumir: a.resumir && hay };
}

export async function leerBandeja(): Promise<PanelBandeja> {
  const [a, ia, tope, g] = await Promise.all([ajustesBandeja(), configIa(), topeMes('chat'),
    uno<{ n: string }>(`SELECT coalesce(sum(costo_usd), 0) AS n FROM sistema.eco_ia_uso WHERE modulo = 'chat' AND creado_en >= ${INICIO_MES}`)]);
  return { ...a, con_ia: !!ia.clave, tope, gastado: Number(g?.n ?? 0) };
}

export async function guardarBandeja(q: Quien, cuerpo: unknown, p: Peticion) {
  if (!esSuperAdmin(q.claims.rol)) throw new HttpError(403, 'Solo el superadministrador puede cambiar la bandeja.', 'sin_permiso');
  const v = ajustesBandejaSchema.safeParse(cuerpo);
  if (!v.success) throw new HttpError(422, v.error.issues[0]!.message, String(v.error.issues[0]!.path[0] ?? 'datos'));
  const vistas = new Set<string>(), etiquetas = v.data.etiquetas.filter((e) => { const k = e.toLowerCase(); return vistas.has(k) ? false : !!vistas.add(k); });
  const d = { ...v.data, etiquetas };
  await ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en, actualizado_por) VALUES ('${CLAVE}', :x, 'string', 'asistente', now(), :u)
    ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now(), actualizado_por = :u`, { x: JSON.stringify(d), u: q.uid });
  recargarConfig();
  await registrarLog(q.uid, 'editar', 'configuracion', `Bandeja de Conversaciones: aviso a los ${d.limite} min, sugerir ${d.sugerir ? 'encendido' : 'apagado'}, resumen ${d.resumir ? 'encendido' : 'apagado'}`, p, { nuevos: d });
  return { ok: true as const, mensaje: 'Bandeja guardada.' };
}
