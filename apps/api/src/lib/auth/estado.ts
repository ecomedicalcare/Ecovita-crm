import { PERMISOS, esSuperAdmin, resolverPermisos, type Permiso } from '@ecovita/shared';
import { uno } from '../pg';

/**
 * Estado vivo de la sesión para cada petición (auditoría H-03): el access token solo dice QUIÉN es; si la cuenta sigue
 * activa, si su sesión (familia de refresh) no fue revocada y QUÉ puede hacer se leen de la base. Así cerrar sesión,
 * «Cerrar sesiones», desactivar la cuenta o quitar un permiso surten efecto al instante (antes el JWT valía 15 min).
 * Caché de 10 s por proceso; olvidarEstado() la limpia en el mismo proceso al revocar o cambiar permisos.
 */
export interface EstadoSesion { activo: boolean; famViva: boolean; rol: string; permisos: Permiso[] }

const TTL_MS = 10_000;
const cache = new Map<string, { e: EstadoSesion; hasta: number }>();

export function olvidarEstado(uid?: number) {
  if (uid === undefined) { cache.clear(); return; }
  for (const k of cache.keys()) if (k.startsWith(`${uid}:`)) cache.delete(k);
}

export async function estadoSesion(uid: number, familia: string | undefined): Promise<EstadoSesion> {
  const clave = `${uid}:${familia ?? ''}`;
  const c = cache.get(clave);
  if (c && c.hasta > Date.now()) return c.e;
  // LAT-015 (cap-2): cuenta, sesión y permisos en UNA consulta (antes eran tres viajes a la base en serie)
  const f = familia && /^[0-9a-f-]{36}$/i.test(familia) ? familia : null;
  const u = await uno<{ activo: boolean; rol: string; fam_viva: boolean; concedidos: string[] }>(
    `SELECT u.activo, u.rol,
            (:f::uuid IS NOT NULL AND EXISTS (SELECT 1 FROM seguridad.sesiones s WHERE s.familia = :f::uuid AND s.revocado_en IS NULL AND s.expira_en > now())) AS fam_viva,
            ARRAY(SELECT p.permiso FROM seguridad.usuario_permisos p WHERE p.usuario_id = u.id) AS concedidos
       FROM seguridad.usuarios u WHERE u.id = :id AND u.deleted_at IS NULL`, { id: uid, f });
  const famViva = !!u?.fam_viva;
  let permisos: Permiso[] = [];
  if (u?.activo) {
    if (esSuperAdmin(u.rol)) permisos = [...PERMISOS];
    else {
      const concedidos = new Set(u.concedidos ?? []);
      permisos = resolverPermisos(Object.fromEntries(PERMISOS.map((p) => [p, concedidos.has(p) ? 1 : 0])), u.rol);
    }
  }
  const e: EstadoSesion = { activo: !!u?.activo, famViva, rol: u?.rol ?? '', permisos };
  cache.set(clave, { e, hasta: Date.now() + TTL_MS });
  if (cache.size > 5000) cache.clear();
  return e;
}
