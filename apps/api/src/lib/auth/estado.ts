import { PERMISOS, esSuperAdmin, resolverPermisos, type Permiso } from '@ecovita/shared';
import { sel, uno } from '../pg';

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
  const u = await uno<{ activo: boolean; rol: string }>('SELECT activo, rol FROM seguridad.usuarios WHERE id = :id AND deleted_at IS NULL', { id: uid });
  let famViva = false;
  if (u && familia && /^[0-9a-f-]{36}$/i.test(familia)) {
    famViva = !!(await uno('SELECT 1 AS x FROM seguridad.sesiones WHERE familia = :f::uuid AND revocado_en IS NULL AND expira_en > now() LIMIT 1', { f: familia }));
  }
  let permisos: Permiso[] = [];
  if (u?.activo) {
    if (esSuperAdmin(u.rol)) permisos = [...PERMISOS];
    else {
      const concedidos = new Set((await sel<{ permiso: string }>('SELECT permiso FROM seguridad.usuario_permisos WHERE usuario_id = :id', { id: uid })).map((f) => f.permiso));
      permisos = resolverPermisos(Object.fromEntries(PERMISOS.map((p) => [p, concedidos.has(p) ? 1 : 0])), u.rol);
    }
  }
  const e: EstadoSesion = { activo: !!u?.activo, famViva, rol: u?.rol ?? '', permisos };
  cache.set(clave, { e, hasta: Date.now() + TTL_MS });
  if (cache.size > 5000) cache.clear();
  return e;
}
