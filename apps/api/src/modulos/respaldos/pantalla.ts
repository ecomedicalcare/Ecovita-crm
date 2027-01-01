import { createReadStream } from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import type { ClaveNueva, EstadoRespaldos, Respaldo } from '@ecovita/shared';
import { HttpError, resumenError } from '@/lib/http';
import { ej, sel, tx, uno } from '@/lib/pg';
import { avisarUsuario } from '@/modulos/acceso/correo';
import type { Peticion } from '@/modulos/acceso/registro';
import { fallo, verificarActual } from '@/modulos/perfil/actual';
import { registrarLog } from '@/modulos/perfil/registro';
import { apartar, archivoBien, carpetaRespaldos, cerrarCortados, claveActiva, correr } from './correr';
import { correoAviso } from './aviso';
import { estadoNube } from './nube/conexion';
import { copiarNube } from './nube/copiar';
import { avisarPrueba, estaAtrasado, estadoPrueba, resumen } from './programado';
import { huellaDe, parejaNueva } from './sobre';

/** Lo que usa la sección «Respaldos» de /base-datos. Solo el superadmin (lo exige la ruta). */
export async function estado(): Promise<EstadoRespaldos> {
  await cerrarCortados();
  const [clave, r, para, nube, prueba, filas] = await Promise.all([
    claveActiva(), resumen(), correoAviso(), estadoNube(), estadoPrueba(),
    sel<Omit<Respaldo, 'hayArchivo' | 'creado_en' | 'fin_en'> & { archivo: string | null; creado_en: Date; fin_en: Date | null }>(
      `SELECT id, tipo, estado, archivo, bytes, tablas, filas, sha256, huella, error, creado_en, fin_en, nube_item IS NOT NULL AS "enNube", prueba, prueba_error AS "pruebaError" FROM sistema.respaldos
        WHERE deleted_at IS NULL AND (estado <> 'error' OR creado_en > now() - interval '30 days') ORDER BY id DESC LIMIT 60`),
  ]);
  return {
    clave: clave ? { huella: clave.huella, creado_en: clave.creado_en.toISOString() } : null,
    atrasado: !!clave && estaAtrasado(r, clave.creado_en),
    avisa: !!para,
    nube,
    prueba,
    ultimo: r.ultimo?.toISOString() ?? null,
    lista: await Promise.all(filas.map(async ({ archivo, ...f }) => ({ ...f, creado_en: f.creado_en.toISOString(), fin_en: f.fin_en?.toISOString() ?? null, hayArchivo: await archivoBien({ archivo, bytes: f.bytes }) }))),
  };
}

/** Genera la pareja; nada se guarda hasta que se confirme que la clave quedó anotada (`activarClave`). */
export const claveNueva = (): ClaveNueva => parejaNueva();

/**
 * Pide la contraseña: quien se encuentre una sesión abierta no puede poner su propia clave y llevarse la base. Se puede
 * repetir con la misma clave (la red cortó la respuesta) sin error.
 */
export async function activarClave(uid: number, publica: string, password: string, p: Peticion) {
  const v = await verificarActual(uid, password, p);
  if (v !== 'ok') throw new HttpError(400, fallo(v, 'La contraseña no es correcta.').error, 'password');
  const huella = huellaDe(publica);
  await tx(async (c) => {
    await ej('UPDATE sistema.respaldo_claves SET activa = false WHERE activa', {}, c);
    await ej('INSERT INTO sistema.respaldo_claves (publica, huella, creado_por) VALUES (:publica, :huella, :uid) ON CONFLICT (publica) DO UPDATE SET activa = true', { publica, huella, uid }, c);
  });
  await registrarLog(uid, 'respaldo_clave', 'sistema', `Clave de respaldos activada: ${huella}`, p);
  await avisarUsuario(uid, 'Cambió la clave de los respaldos', 'Clave de respaldos activada', [`Desde ahora los respaldos de la base se abren con la clave de recuperación ${huella}.`], p);
  return { huella };
}

/** Lo empieza y responde enseguida; la pantalla consulta el estado mientras corre. */
export async function crear(uid: number, p: Peticion, conPrueba = false) {
  const t = await apartar('manual', uid);
  await registrarLog(uid, 'respaldo_crear', 'sistema', `Respaldo ${t.id} pedido a mano${conPrueba ? ', con prueba de restauración' : ''}`, p);
  void correr(t.id, t.publica, conPrueba).then(async (bien) => {
    await avisarPrueba().catch((e: unknown) => console.warn('[respaldos] prueba:', resumenError(e)));
    if (bien) await copiarNube();
  });
  return { id: t.id };
}

export async function descargar(uid: number, id: number, p: Peticion): Promise<Response> {
  const r = Number.isSafeInteger(id) && id > 0
    ? await uno<{ archivo: string; bytes: number }>("SELECT archivo, bytes FROM sistema.respaldos WHERE id = :id AND estado = 'listo' AND deleted_at IS NULL", { id }) : undefined;
  if (!r || !(await archivoBien(r))) throw new HttpError(404, 'Ese respaldo ya no está en el servidor.', 'no_encontrado');
  const nombre = path.basename(r.archivo);
  // Sin anotarlo en la bitácora no sale (SEG-7)
  await registrarLog(uid, 'respaldo_descargar', 'sistema', `Respaldo descargado: ${nombre}`, p, { estricto: true });
  return new Response(Readable.toWeb(createReadStream(path.join(carpetaRespaldos(), nombre))) as ReadableStream, {
    headers: {
      'Content-Type': 'application/octet-stream', 'Content-Length': String(r.bytes),
      'Content-Disposition': `attachment; filename="${nombre}"`, 'Cache-Control': 'no-store, private', 'X-Content-Type-Options': 'nosniff',
    },
  });
}
