import { randomBytes } from 'node:crypto';
import { sedeTabletaSchema, type KioscoDatos, type TabletaSede } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { permitir } from '@/lib/limites';
import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { validar, type Quien } from '../nomina/comun';
import { registrarLog } from '../perfil/registro';
import { exigirPonche, huellaDe } from './comun';
import { guardarMarca, leerKiosco, verEstado } from './kiosco';

/**
 * El enlace propio de la tablet de ponche (pon-5, Carlos 26-dic-2026): abre el kiosco de una sede sin iniciar sesión. Solo
 * se guarda la huella de la llave, así que el enlace se ve una vez. La llave no da acceso a nada más: con ella solo se ve
 * la lista de nombres con PIN y se marca, siempre con PIN y foto, en la sede del enlace.
 */
const M = 'ponche';

export async function verTabletas(q: Quien): Promise<TabletaSede[]> {
  exigirPonche(q);
  return sel<TabletaSede>(`SELECT s.id::int AS sucursal_id, s.nombre AS sede, t.creado_en, t.ultimo_uso FROM finanzas.sucursales s
    LEFT JOIN nomina.tabletas_ponche t ON t.sucursal_id = s.id AND t.deleted_at IS NULL
    WHERE s.deleted_at IS NULL AND s.activo ORDER BY s.principal DESC, s.orden, s.nombre`, {});
}

/** Crea el enlace de la sede; si ya tenía uno, el anterior deja de servir. */
export async function crearTableta(q: Quien, i: unknown, p: Peticion) {
  exigirPonche(q);
  const { sucursal_id: s } = validar(sedeTabletaSchema, i);
  const llave = randomBytes(24).toString('base64url');
  const sede = await tx(async (c) => {
    // la fila de la sede hace de candado: dos «Crear» a la vez no dejan dos enlaces
    const r = await uno<{ nombre: string }>(`SELECT nombre FROM finanzas.sucursales WHERE id = :s AND deleted_at IS NULL AND activo FOR UPDATE`, { s }, c);
    if (!r) throw new HttpError(404, 'Esa sede no existe o está desactivada.', 'sucursal_id');
    await ej(`UPDATE nomina.tabletas_ponche SET deleted_at = now(), deleted_by = :u WHERE sucursal_id = :s AND deleted_at IS NULL`, { s, u: q.uid }, c);
    await ej(`INSERT INTO nomina.tabletas_ponche (sucursal_id, llave_huella, creado_por) VALUES (:s, :h, :u)`, { s, h: huellaDe(llave), u: q.uid }, c);
    return r.nombre;
  });
  await registrarLog(q.uid, 'tableta_enlace', M, `Creó el enlace de la tablet de ponche de ${sede} (el anterior deja de servir)`, p, { referencia: s });
  return { mensaje: 'Enlace creado.', llave };
}

export async function quitarTableta(q: Quien, i: unknown, p: Peticion) {
  exigirPonche(q);
  const { sucursal_id: s } = validar(sedeTabletaSchema, i);
  const n = await ej(`UPDATE nomina.tabletas_ponche SET deleted_at = now(), deleted_by = :u WHERE sucursal_id = :s AND deleted_at IS NULL`, { s, u: q.uid });
  if (!n) throw new HttpError(404, 'Esa sede no tiene un enlace vigente.', 'sucursal_id');
  await registrarLog(q.uid, 'tableta_quitar', M, 'Quitó el enlace de la tablet de ponche', p, { referencia: s });
  return { mensaje: 'Enlace quitado: esa tablet ya no puede marcar.' };
}

/** La sede del enlace; 403 (no 401) para que la web no intente renovar una sesión que la tablet no tiene. */
async function sedeDe(llave: string, p: Peticion): Promise<{ id: number; nombre: string }> {
  const t = llave.length >= 20 ? await uno<{ t: number; id: number; nombre: string }>(`SELECT t.id::int AS t, s.id::int, s.nombre FROM nomina.tabletas_ponche t
    JOIN finanzas.sucursales s ON s.id = t.sucursal_id AND s.deleted_at IS NULL AND s.activo
    WHERE t.llave_huella = :h AND t.deleted_at IS NULL`, { h: huellaDe(llave) }) : null;
  if (!t) {
    if (await permitir(`tableta-rechazo:${p.ip}`, 1, 3600)) await registrarLog(0, 'tableta_rechazada', M, `Enlace de tablet de ponche no válido desde ${p.ip}`, p);
    throw new HttpError(403, 'Este enlace ya no sirve. Pide uno nuevo a RR. HH.', 'enlace');
  }
  if (!(await permitir(`tableta:${t.t}`, 120, 60))) throw new HttpError(429, 'Demasiados intentos: espera un minuto.', 'limite');
  await ej(`UPDATE nomina.tabletas_ponche SET ultimo_uso = now() WHERE id = :t`, { t: t.t });
  return { id: t.id, nombre: t.nombre };
}

export async function datosTableta(llave: string, p: Peticion): Promise<KioscoDatos> {
  const sede = await sedeDe(llave, p);
  return { personas: (await leerKiosco()).personas, sedes: [sede] };
}
export async function estadoTableta(llave: string, i: unknown, p: Peticion) {
  await sedeDe(llave, p);
  return verEstado(0, i, p);
}
export async function marcarTableta(llave: string, i: Record<string, unknown>, p: Peticion) {
  const sede = await sedeDe(llave, p);
  return guardarMarca(0, { ...i, sucursal_id: sede.id }, p);
}
