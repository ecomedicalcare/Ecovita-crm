import { randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { HORAS_AVISO, esSuperAdmin, type EstadoNube } from '@ecovita/shared';
import { cifrar, descifrar } from '@/lib/cifrado';
import { HttpError, resumenError } from '@/lib/http';
import { ej, tx, uno } from '@/lib/pg';
import { avisarUsuario } from '@/modulos/acceso/correo';
import { paseVincular } from '@/modulos/acceso/externo/cuenta';
import { PERMISO_ONEDRIVE, type Permiso } from '@/modulos/acceso/externo/flujo';
import { config } from '@/modulos/acceso/externo/proveedores';
import type { Peticion } from '@/modulos/acceso/registro';
import { fallo, verificarActual } from '@/modulos/perfil/actual';
import { registrarLog } from '@/modulos/perfil/registro';
import { carpetaRespaldos } from '../correr';
import { esPerdida } from './archivos';
import { ErrorNube, borrar, listar, subir, type DarPermiso } from './graph';

/**
 * Conexión con el OneDrive de la clínica (res-2). Usa la misma app de Microsoft y la misma dirección de vuelta que el
 * inicio de sesión, así que no hay nada nuevo que registrar: solo pide el permiso de su propia carpeta. El permiso largo
 * se guarda cifrado; el corto vive en memoria.
 */
export interface Conexion {
  cuenta: string; cuenta_id: string; token: Buffer; conectado_en: Date; reconectar: boolean; error: string | null;
  total: number | null; completa_en: Date | null; revisada_en: Date | null; latido_en: Date | null;
}
export const conexion = () => uno<Conexion & Record<string, unknown>>(
  'SELECT cuenta, cuenta_id, token, conectado_en, reconectar, error, total, completa_en, revisada_en, latido_en FROM sistema.respaldo_nube WHERE token IS NOT NULL');

interface Vigente { acceso: string; vence: number }
interface Canje { access_token?: string; refresh_token?: string; expires_in?: number; error?: string }

/** Cambia el permiso largo por uno corto. Microsoft suele devolver otro largo: hay que guardar siempre el último. */
async function canjear(refresco: string): Promise<Vigente & { refresco: string }> {
  const c = config('microsoft');
  if (!c) throw new ErrorNube('sin_app', 'Falta la app de Microsoft en el servidor.');
  const r = await fetch(c.token, {
    method: 'POST', signal: AbortSignal.timeout(20_000), headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refresco, client_id: c.clienteId, client_secret: c.secreto,
      scope: `offline_access https://graph.microsoft.com/${PERMISO_ONEDRIVE}` }),
  }).catch(() => null);
  const j = (await r?.json().catch(() => null)) as Canje | null | undefined;
  if (r?.ok && j?.access_token) return { acceso: j.access_token, vence: Date.now() + (Number(j.expires_in) || 3600) * 1000 - 300_000, refresco: j.refresh_token ?? refresco };
  if (j?.error === 'invalid_grant' || j?.error === 'interaction_required') throw new ErrorNube('reconectar', 'Microsoft ya no acepta el permiso. Vuelve a conectar OneDrive.');
  if (j?.error === 'invalid_client') throw new ErrorNube('secreto', 'El secreto de la app de Microsoft venció o no es correcto. Hay que crear uno nuevo y ponerlo en el servidor.');
  throw new ErrorNube('sin_conexion', 'No hubo conexión con Microsoft.');
}

/** El permiso de una vuelta de copia: lo renueva solo y guarda el largo nuevo. Varias subidas a la vez comparten la renovación. */
export function permisoDe(c: Pick<Conexion, 'token'>, vuelta: string): DarPermiso {
  let largo = '', v: Vigente | null = null, pidiendo: Promise<string> | null = null, pedidoEn = 0;
  return (nuevo) => {
    if (pidiendo) return pidiendo;
    if (v && Date.now() < v.vence && !(nuevo && Date.now() - pedidoEn > 10_000)) return Promise.resolve(v.acceso);
    pidiendo = (async () => {
      if (!largo) {
        try { largo = descifrar(c.token).toString('utf8'); } catch { throw new ErrorNube('reconectar', 'Cambió la clave de cifrado del servidor. Vuelve a conectar OneDrive.'); }
      }
      const t = await canjear(largo);
      if (t.refresco !== largo) await ej('UPDATE sistema.respaldo_nube SET token = :t WHERE vuelta = :vuelta', { t: cifrar(Buffer.from(t.refresco)), vuelta });
      largo = t.refresco;
      v = t;
      pedidoEn = Date.now();
      return t.acceso;
    })().finally(() => { pidiendo = null; });
    return pidiendo;
  };
}

/** Dirección de ida a Microsoft. Pide la contraseña: conectar otra cuenta se llevaría las copias (cifradas) a otro lado. */
export async function pedirConexion(uid: number, password: string, p: Peticion) {
  if (!config('microsoft')) throw new HttpError(409, 'Falta la app de Microsoft en el servidor.', 'sin_app');
  const v = await verificarActual(uid, password, p);
  if (v !== 'ok') throw new HttpError(400, fallo(v, 'La contraseña no es correcta.').error, 'password');
  return { url: `/api/auth/microsoft?onedrive=${encodeURIComponent(await paseVincular(uid, 'microsoft', 'onedrive'))}` };
}

export type ResultadoConexion = 'listo' | 'permiso' | 'sin_onedrive' | 'fallo';

/** Vuelta de Microsoft: antes de guardar nada prueba todo lo que usa la copia: subir de una vez y por trozos, listar y borrar. */
export async function conectar(uid: number, cuentaId: string, d: Permiso, p: Peticion): Promise<ResultadoConexion> {
  const quien = await uno<{ rol: string }>('SELECT rol FROM seguridad.usuarios WHERE id = :uid AND activo AND deleted_at IS NULL', { uid });
  if (!quien || !esSuperAdmin(quien.rol)) return 'fallo';
  if (!d.refresco || !d.alcance.toLowerCase().includes(PERMISO_ONEDRIVE.toLowerCase())) return 'permiso';
  const local = path.join(carpetaRespaldos(), `nube-prueba-${randomUUID()}.tmp`);
  let largo = d.refresco;
  try {
    const t = await canjear(d.refresco), permiso = () => Promise.resolve(t.acceso);
    largo = t.refresco;
    await mkdir(path.dirname(local), { recursive: true });
    await writeFile(local, 'Prueba de conexión de Ecognia', { mode: 0o600 });
    const destino = `base/prueba-${Date.now()}.txt`;
    await subir(permiso, local, destino);
    const it = await subir(permiso, local, destino, 0);
    await listar(permiso, 'base');
    await borrar(permiso, it.id);
  } catch (e) {
    console.error('[respaldos nube] conectar:', e instanceof ErrorNube ? `${e.estado} ${e.codigo}` : resumenError(e));
    if (!(e instanceof ErrorNube)) return 'fallo';
    return e.estado === 404 || /notProvisioned|mysite|resourceNotFound/i.test(e.codigo) ? 'sin_onedrive' : e.estado === 403 ? 'permiso' : 'fallo';
  } finally {
    await rm(local, { force: true }).catch(() => undefined);
  }
  await tx(async (c) => {
    const antes = await uno<{ cuenta_id: string }>('SELECT cuenta_id FROM sistema.respaldo_nube FOR UPDATE', {}, c);
    if (antes && antes.cuenta_id !== cuentaId) { // otra cuenta: allá no hay nada todavía
      await ej('DELETE FROM sistema.respaldo_archivos', {}, c);
      await ej('UPDATE sistema.respaldos SET nube_item = NULL, nube_en = NULL WHERE nube_item IS NOT NULL', {}, c);
    }
    await ej(`INSERT INTO sistema.respaldo_nube (cuenta, cuenta_id, token, conectado_por) VALUES (:cuenta, :cuentaId, :token, :uid)
      ON CONFLICT (id) DO UPDATE SET cuenta = excluded.cuenta, cuenta_id = excluded.cuenta_id, token = excluded.token, conectado_por = excluded.conectado_por,
        conectado_en = now(), reconectar = false, error = NULL, latido_en = NULL, vuelta = NULL, completa_en = NULL, revisada_en = NULL, total = NULL`,
    { cuenta: d.cuenta, cuentaId, token: cifrar(Buffer.from(largo)), uid }, c);
  });
  await registrarLog(uid, 'respaldo_nube_conectar', 'sistema', `OneDrive conectado: ${d.cuenta}`, p);
  await avisarUsuario(uid, 'Se conectó OneDrive a los respaldos', 'OneDrive conectado', [`Desde ahora los respaldos de Ecognia y sus archivos se copian cifrados en el OneDrive de ${d.cuenta}.`], p);
  return 'listo';
}

/** Olvida el permiso. Lo ya copiado se queda en OneDrive. */
export async function desconectar(uid: number, p: Peticion) {
  const n = await ej('UPDATE sistema.respaldo_nube SET token = NULL, latido_en = NULL, vuelta = NULL, error = NULL, reconectar = false WHERE token IS NOT NULL');
  if (n) await registrarLog(uid, 'respaldo_nube_desconectar', 'sistema', 'OneDrive desconectado de los respaldos', p);
  return { ok: true };
}

/** El superadmin confirma que esos archivos se borraron a propósito: sus copias se quitan a los 90 días, como cualquiera. */
export async function aceptarBorrados(uid: number, p: Peticion) {
  const n = await ej('UPDATE sistema.respaldo_archivos SET borrado_ok = true WHERE falta_desde IS NOT NULL AND NOT borrado_ok');
  if (n) await registrarLog(uid, 'respaldo_nube_borrados', 'sistema', `Confirmó que ${n} archivos se borraron a propósito`, p);
  return { ok: true };
}

/** Sin señal en 10 minutos, la vuelta se cortó. */
export const MINUTOS_LATIDO = 10;
const viva = (c: Pick<Conexion, 'latido_en'>) => !!c.latido_en && Date.now() - c.latido_en.getTime() < MINUTOS_LATIDO * 60_000;
export const nubeAtrasada = (c: Pick<Conexion, 'reconectar' | 'completa_en' | 'conectado_en'>, ahora = Date.now()) =>
  c.reconectar || ahora - (c.completa_en ?? c.conectado_en).getTime() > HORAS_AVISO * 3600_000;

export async function estadoNube(): Promise<EstadoNube> {
  // Lo copiado con una clave anterior no cuenta: se vuelve a subir con la de ahora
  const [c, n] = await Promise.all([conexion(), uno<{ n: number; faltan: number; habia: number }>(`SELECT count(*)::int AS habia,
      count(*) FILTER (WHERE falta_desde IS NULL AND huella = (SELECT huella FROM sistema.respaldo_claves WHERE activa))::int AS n,
      count(*) FILTER (WHERE falta_desde IS NOT NULL AND NOT borrado_ok)::int AS faltan FROM sistema.respaldo_archivos`)]);
  return {
    disponible: !!config('microsoft'),
    conexion: c ? { cuenta: c.cuenta, desde: c.conectado_en.toISOString() } : null,
    copiando: !!c && viva(c), reconectar: !!c?.reconectar, atrasada: !!c && nubeAtrasada(c),
    completa: c?.completa_en?.toISOString() ?? null, error: c?.error ?? null,
    archivos: { copiados: n?.n ?? 0, total: c?.total ?? null },
    perdidos: c && n && esPerdida(n.faltan, n.habia) ? n.faltan : 0,
  };
}
