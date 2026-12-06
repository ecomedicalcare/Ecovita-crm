import { COOKIES_VERSION, TERMINOS_VERSION, type EstadoLegal } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';

/**
 * Aviso «Privacidad y cookies» y aceptación de los Términos (migración 080). Cada usuario solo lee y escribe lo suyo.
 * Solo se registra la versión vigente: una versión vieja (pestaña abierta antes de publicar otra) responde 409.
 */
export async function estadoLegal(usuarioId: number): Promise<EstadoLegal> {
  const filas = await sel<{ documento: string }>(
    `SELECT documento FROM seguridad.aceptaciones_legales
      WHERE usuario_id = :uid AND ((documento = 'terminos' AND version = :vt) OR (documento = 'cookies' AND version = :vc))`,
    { uid: usuarioId, vt: TERMINOS_VERSION, vc: COOKIES_VERSION },
  );
  const tiene = (d: string) => filas.some((f) => f.documento === d);
  return {
    terminos: { version: TERMINOS_VERSION, aceptado: tiene('terminos') },
    cookies: { version: COOKIES_VERSION, visto: tiene('cookies') },
  };
}

const VIGENTE = { terminos: TERMINOS_VERSION, cookies: COOKIES_VERSION } as const;

export async function anotarLegal(usuarioId: number, cuerpo: unknown, p: Peticion): Promise<EstadoLegal> {
  const { documento, version } = (cuerpo ?? {}) as { documento?: unknown; version?: unknown };
  if (documento !== 'terminos' && documento !== 'cookies') throw new HttpError(400, 'Documento no válido', 'documento');
  if (version !== VIGENTE[documento]) throw new HttpError(409, 'El texto cambió. Recarga la página para ver la versión vigente.', 'version');
  const accion = documento === 'terminos' ? 'aceptado' : 'visto';
  const n = await ej(
    `INSERT INTO seguridad.aceptaciones_legales (usuario_id, documento, version, accion, ip, agente)
     VALUES (:uid, :doc, :ver, :acc, :ip, :ua) ON CONFLICT (usuario_id, documento, version) DO NOTHING`,
    { uid: usuarioId, doc: documento, ver: version, acc: accion, ip: p.ip, ua: p.ua.slice(0, 500) },
  );
  if (n) {
    const texto = documento === 'terminos' ? `Aceptó los Términos de uso v${version}` : `Vio el aviso de cookies v${version}`;
    await registrarLog(usuarioId, documento === 'terminos' ? 'aceptar_terminos' : 'ver_cookies', 'legal', texto, p, { referencia: usuarioId });
  }
  return estadoLegal(usuarioId);
}
