import { CANALES_LISTOS, normalizarSuscripciones, type EquipoAvisos, type MisAvisos, type PerfilAviso, type PersonaAvisos, type SuscripcionAviso } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';
import { suscripcionesDe, suscripcionesPorPersona, temasDe, type Quien } from './comun';

/** Lecturas de Avisos: los míos (Perfil › Avisos) y los del equipo (Configuración › Notificaciones › Avisos al equipo). */

export async function misAvisos(q: Quien): Promise<MisAvisos> {
  const temas = temasDe(q.claims.rol, q.claims.permisos);
  const u = await uno<{ email: string | null; telefono: string | null }>('SELECT email, telefono FROM seguridad.usuarios WHERE id = :uid', { uid: q.uid });
  return {
    temas,
    suscripciones: normalizarSuscripciones(await suscripcionesDe(q.uid), temas),
    correo: u?.email ?? '', telefono: u?.telefono ?? '', listos: [...CANALES_LISTOS],
  };
}

export async function perfiles(): Promise<PerfilAviso[]> {
  const filas = await sel<{ id: number; nombre: string; suscripciones: SuscripcionAviso[]; usuarios: number }>(`SELECT p.id::int AS id, p.nombre, p.suscripciones,
      (SELECT count(DISTINCT s.usuario_id)::int FROM sistema.avisos_suscripciones s WHERE s.perfil_id = p.id) AS usuarios
    FROM sistema.avisos_perfiles p WHERE p.deleted_at IS NULL ORDER BY p.nombre`);
  return filas.map((f) => ({ ...f, suscripciones: Array.isArray(f.suscripciones) ? f.suscripciones : [] }));
}

export async function equipo(): Promise<EquipoAvisos> {
  const [gente, porPersona, lista, cuenta] = await Promise.all([
    sel<{ id: number; nombre: string; rol: string; permisos: string[]; perfil: string | null }>(`SELECT u.id::int AS id, coalesce(nullif(u.nombre, ''), u.usuario) AS nombre, u.rol,
        ARRAY(SELECT p.permiso FROM seguridad.usuario_permisos p WHERE p.usuario_id = u.id) AS permisos,
        (SELECT ap.nombre FROM sistema.avisos_suscripciones s JOIN sistema.avisos_perfiles ap ON ap.id = s.perfil_id AND ap.deleted_at IS NULL
          WHERE s.usuario_id = u.id LIMIT 1) AS perfil
      FROM seguridad.usuarios u WHERE u.activo AND u.deleted_at IS NULL ORDER BY nombre`),
    suscripcionesPorPersona(),
    perfiles(),
    uno<{ enviados: number; fallidos: number }>(`SELECT count(*) FILTER (WHERE estado = 'enviado')::int AS enviados, count(*) FILTER (WHERE estado = 'fallido')::int AS fallidos
      FROM sistema.avisos_envios WHERE enviado_en > now() - interval '7 days'`),
  ]);
  const personas: PersonaAvisos[] = gente.map((g) => {
    const temas = temasDe(g.rol, g.permisos ?? []);
    return { id: g.id, nombre: g.nombre, rol: g.rol, temas, suscripciones: normalizarSuscripciones(porPersona.get(g.id) ?? [], temas), perfil: g.perfil ?? '' };
  });
  // Primero quien puede recibir algo: el resto solo necesita permisos (se dan en Usuarios)
  personas.sort((a, b) => Number(b.temas.length > 0) - Number(a.temas.length > 0));
  return { personas, perfiles: lista, enviados7d: cuenta?.enviados ?? 0, fallidos7d: cuenta?.fallidos ?? 0 };
}
