import { createReadStream, existsSync } from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import type { ClaveNueva, EstadoRespaldos, Respaldo } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '@/modulos/acceso/registro';
import { registrarLog } from '@/modulos/perfil/registro';
import { apartar, carpetaRespaldos, cerrarCortados, claveActiva, correr } from './correr';
import { estaAtrasado, resumen } from './programado';
import { huellaDe, parejaNueva } from './sobre';

/** Lo que usa la sección «Respaldos» de /base-datos. Solo el superadmin (lo exige la ruta). */
const enDisco = (archivo: string | null) => !!archivo && existsSync(path.join(carpetaRespaldos(), path.basename(archivo)));

export async function estado(): Promise<EstadoRespaldos> {
  await cerrarCortados();
  const [clave, r, filas] = await Promise.all([
    claveActiva(), resumen(),
    sel<Omit<Respaldo, 'hayArchivo' | 'creado_en' | 'fin_en'> & { archivo: string | null; creado_en: Date; fin_en: Date | null }>(
      `SELECT id, tipo, estado, archivo, bytes, tablas, filas, sha256, huella, error, creado_en, fin_en FROM sistema.respaldos
        WHERE deleted_at IS NULL AND (estado <> 'error' OR creado_en > now() - interval '30 days') ORDER BY id DESC LIMIT 60`),
  ]);
  return {
    clave: clave ? { huella: clave.huella, creado_en: clave.creado_en.toISOString() } : null,
    atrasado: !!clave && !!r && estaAtrasado(r, clave.creado_en),
    ultimo: r?.ultimo?.toISOString() ?? null,
    lista: filas.map(({ archivo, ...f }) => ({ ...f, creado_en: f.creado_en.toISOString(), fin_en: f.fin_en?.toISOString() ?? null, hayArchivo: enDisco(archivo) })),
  };
}

/** Genera la pareja; nada se guarda hasta que se confirme que la clave quedó anotada (`activarClave`). */
export const claveNueva = (): ClaveNueva => parejaNueva();

export async function activarClave(uid: number, publica: string, p: Peticion) {
  const huella = huellaDe(publica);
  await tx(async (c) => {
    await ej('UPDATE sistema.respaldo_claves SET activa = false WHERE activa', {}, c);
    await ej('INSERT INTO sistema.respaldo_claves (publica, huella, creado_por) VALUES (:publica, :huella, :uid)', { publica, huella, uid }, c);
  });
  await registrarLog(uid, 'respaldo_clave', 'sistema', `Clave de respaldos activada: ${huella}`, p);
  return { huella };
}

/** Lo empieza y responde enseguida; la pantalla consulta el estado mientras corre. */
export async function crear(uid: number, p: Peticion) {
  const t = await apartar('manual', uid);
  await registrarLog(uid, 'respaldo_crear', 'sistema', `Respaldo ${t.id} pedido a mano`, p);
  void correr(t.id, t.publica);
  return { id: t.id };
}

export async function descargar(uid: number, id: number, p: Peticion): Promise<Response> {
  const r = Number.isSafeInteger(id) && id > 0
    ? await uno<{ archivo: string; bytes: number }>("SELECT archivo, bytes FROM sistema.respaldos WHERE id = :id AND estado = 'listo' AND deleted_at IS NULL", { id }) : undefined;
  if (!r || !enDisco(r.archivo)) throw new HttpError(404, 'Ese respaldo ya no está en el servidor.', 'no_encontrado');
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
