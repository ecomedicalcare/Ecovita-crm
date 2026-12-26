import { PERSONAL_DE_FABRICA, ajustesAspectoSchema, personalEcoSchema, sanearAspecto, type AjustesAspecto, type MiEco, type PersonalEco } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, tx, uno } from '@/lib/pg';
import { cfgTexto, recargarConfig } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import type { Quien } from '../agenda/comun';
import { registrarLog } from '../perfil/registro';
import { ajustesGlobo } from './globo-ajustes';
import { soloSuper } from './recorridos-ajustes';

/** eco-12 · La esfera, el saludo (solo superadministrador; cada cambio a la bitácora) y lo que cada persona cambia para sí misma. */
const AJUSTES = 'eco_aspecto';

const leido = (t: string | undefined): AjustesAspecto => { try { return sanearAspecto(JSON.parse(t ?? 'null')); } catch { return sanearAspecto(null); } };
export const ajustesAspecto = async (): Promise<AjustesAspecto> => leido(await cfgTexto(AJUSTES, 'null'));

export async function guardarAspecto(q: Quien, cuerpo: unknown, p: Peticion) {
  soloSuper(q);
  const a = ajustesAspectoSchema.parse(cuerpo);
  const antes = await tx(async (c) => {
    await ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en) VALUES (:k, '{}', 'string', 'eco', now()) ON CONFLICT (clave) DO NOTHING`, { k: AJUSTES }, c);
    const f = await uno<{ valor: string }>('SELECT valor FROM sistema.configuracion WHERE clave = :k FOR UPDATE', { k: AJUSTES }, c);
    await ej('UPDATE sistema.configuracion SET valor = :x, actualizado_en = now() WHERE clave = :k', { k: AJUSTES, x: JSON.stringify(a) }, c);
    return leido(f?.valor);
  });
  recargarConfig();
  await registrarLog(q.uid, 'editar', 'configuracion', 'Eco: esfera y saludo', p, { antes: { ...antes }, nuevos: { ...a } });
  return { ok: true, mensaje: 'Guardado. Los demás equipos lo ven en unos minutos.' };
}

async function guardado(uid: number): Promise<PersonalEco> {
  const r = personalEcoSchema.safeParse(await uno('SELECT sin_voz, sin_globo, sitio FROM sistema.eco_avisos WHERE usuario_id = :uid', { uid }));
  return r.success ? r.data : PERSONAL_DE_FABRICA;
}
/** Lo suyo, si la clínica lo permite; si no, como si no hubiera cambiado nada (y vuelve si lo permite otra vez). */
export const personalDe = async (uid: number): Promise<PersonalEco> => ((await ajustesAspecto()).personal ? guardado(uid) : PERSONAL_DE_FABRICA);

export async function leerMio(q: Quien): Promise<MiEco> {
  const [{ personal }, mio, g] = await Promise.all([ajustesAspecto(), guardado(q.uid), ajustesGlobo()]);
  return { permitido: personal, mio, clinica: g.sitio, globo: g.modo !== 'apagado' };
}

/** Solo sobre lo suyo. */
export async function guardarMio(q: Quien, cuerpo: unknown) {
  const m = personalEcoSchema.parse(cuerpo);
  if (!(await ajustesAspecto()).personal) throw new HttpError(403, 'Por ahora esto lo decide la clínica.', 'sin_permiso');
  await ej(`INSERT INTO sistema.eco_avisos (usuario_id, sin_voz, sin_globo, sitio) VALUES (:uid, :v, :g, :s::jsonb)
    ON CONFLICT (usuario_id) DO UPDATE SET sin_voz = excluded.sin_voz, sin_globo = excluded.sin_globo, sitio = excluded.sitio, actualizado_en = now()`,
  { uid: q.uid, v: m.sin_voz, g: m.sin_globo, s: JSON.stringify(m.sitio) });
  return { ok: true, mensaje: 'Guardado. Vale en todos tus equipos.' };
}
