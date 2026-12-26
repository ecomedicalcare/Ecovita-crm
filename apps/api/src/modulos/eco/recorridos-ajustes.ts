import { ajustarRecorridoSchema, esSuperAdmin, generalRecorridosSchema, sanearRecorridos, type AjustesRecorridos } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, tx, uno } from '@/lib/pg';
import { cfgTexto, recargarConfig } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import type { Quien } from '../agenda/comun';
import { registrarLog } from '../perfil/registro';

/** eco-11 · Los ajustes de los recorridos (solo superadministrador; cada cambio a la bitácora). */
const AJUSTES = 'eco_recorridos';

/** Ajustes dañados o sin guardar: los de fábrica. */
const leido = (t: string | undefined): AjustesRecorridos => { try { return sanearRecorridos(JSON.parse(t ?? 'null')); } catch { return sanearRecorridos(null); } };
export const ajustesRecorridos = async (): Promise<AjustesRecorridos> => leido(await cfgTexto(AJUSTES, 'null'));

export const soloSuper = (q: Quien) => { if (!esSuperAdmin(q.claims.rol)) throw new HttpError(403, 'Solo el superadministrador puede cambiar esto.', 'sin_permiso'); };

/**
 * Cambia una parte y conserva lo demás. Lee la fila de la base, no la memoria (que puede tener un minuto o venir vacía si la base
 * falló), y la retiene mientras guarda, para que dos personas no se pisen.
 */
async function guardar(q: Quien, que: string, p: Peticion, cambiar: (a: AjustesRecorridos) => AjustesRecorridos, de: (a: AjustesRecorridos) => Record<string, unknown>) {
  const [antes, nuevos] = await tx(async (c) => {
    await ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en) VALUES (:k, '{}', 'string', 'eco', now()) ON CONFLICT (clave) DO NOTHING`, { k: AJUSTES }, c);
    const f = await uno<{ valor: string }>('SELECT valor FROM sistema.configuracion WHERE clave = :k FOR UPDATE', { k: AJUSTES }, c), a = leido(f?.valor), n = sanearRecorridos(cambiar(a));
    await ej('UPDATE sistema.configuracion SET valor = :x, actualizado_en = now() WHERE clave = :k', { k: AJUSTES, x: JSON.stringify(n) }, c);
    return [de(a), de(n)] as const;
  });
  recargarConfig();
  await registrarLog(q.uid, 'editar', 'configuracion', que, p, { antes, nuevos });
}

export async function guardarGeneral(q: Quien, cuerpo: unknown, p: Peticion) {
  soloSuper(q);
  const x = generalRecorridosSchema.parse(cuerpo);
  await guardar(q, 'Eco: bienvenida y recorridos', p, (a) => ({ ...a, ...x }), ({ bienvenida, narrar, sugerir }) => ({ bienvenida, narrar, sugerir }));
  return { ok: true, mensaje: 'Guardado.' };
}

export async function guardarRecorrido(q: Quien, cuerpo: unknown, p: Peticion) {
  soloSuper(q);
  const { clave: k, encendido, obligatorio, textos } = ajustarRecorridoSchema.parse(cuerpo);
  await guardar(q, `Eco: recorrido «${k}»`, p,
    (a) => ({ ...a, apagados: [...a.apagados.filter((x) => x !== k), ...(encendido ? [] : [k])], obligatorios: { ...a.obligatorios, [k]: obligatorio }, textos: { ...a.textos, [k]: textos } }),
    (a) => ({ encendido: !a.apagados.includes(k), obligatorio: a.obligatorios[k] ?? [], textos: a.textos[k] ?? {} }));
  return { ok: true, mensaje: 'Recorrido guardado.' };
}
