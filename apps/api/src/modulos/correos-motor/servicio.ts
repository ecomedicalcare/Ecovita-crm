import {
  CORREOS, SECCIONES_CORREO, anexoEjemplo, datosVistaCorreo, correoPlantillaSchema, defCorreo, dibujarCorreo, esClaveCorreo, tienePermiso,
  type AccessClaims, type ClaveCorreo, type CorreoFicha, type CorreoPlantilla, type SeccionCorreo,
} from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { permitir } from '@/lib/limites';
import { ej, sel, tx, uno } from '@/lib/pg';

import type { Peticion } from '../acceso/registro';
import { correo } from '../agenda/avisos/canales';
import { registrarLog } from '../perfil/registro';
import { correoHoy } from './hoy';
import { marcaCorreo } from './marca';

/**
 * doc-5a: Plantillas › Correos. Cada correo vive en documentos.plantillas (tipo «correo», su clave). Hay a lo más una
 * publicada (la que sale) y un borrador encima (versión mayor). Publicar sube el borrador y la anterior queda en el
 * historial. Cada sección pide el permiso de edición de su módulo; todo cambio va a la bitácora.
 */
export type Quien = { uid: number; claims: AccessClaims };
type Fila = { id: number; version: number; estado: string; contenido: unknown; actualizado_en: string };

export const seccionesPermitidas = (q: Quien) => (Object.keys(SECCIONES_CORREO) as SeccionCorreo[])
  .filter((s) => SECCIONES_CORREO[s].permisos.every((p) => tienePermiso(q.claims.permisos, q.claims.rol, p)));

function exigirClave(q: Quien, v: unknown): ClaveCorreo {
  if (!esClaveCorreo(v)) throw new HttpError(422, 'Correo no reconocido.', 'clave');
  if (!seccionesPermitidas(q).includes(defCorreo(v)!.seccion)) throw new HttpError(403, 'No tienes permiso para editar este correo. Contacta al superadministrador.', 'permiso');
  return v;
}
function contenidoValido(v: unknown): CorreoPlantilla {
  const r = correoPlantillaSchema.safeParse(v);
  if (!r.success) throw new HttpError(422, r.error.issues[0]?.message ?? 'El correo no tiene un formato válido.', String(r.error.issues[0]?.path?.[0] ?? 'contenido'));
  return r.data;
}
const version = (f: Fila | null | undefined) => {
  if (!f) return null;
  const c = correoPlantillaSchema.safeParse(f.contenido);
  return c.success ? { id: f.id, version: f.version, contenido: c.data, actualizado_en: f.actualizado_en } : null;
};
const filas = (claves: string[]) => sel<Fila & { clave: string }>(`SELECT id::int, clave, version, estado, contenido, actualizado_en FROM documentos.plantillas
  WHERE tipo = 'correo' AND clave = ANY(:claves) AND idioma = 'es' AND coalesce(empresa_id, 0) = 0 AND deleted_at IS NULL ORDER BY version DESC`, { claves });

export async function fichas(q: Quien): Promise<{ secciones: SeccionCorreo[]; correos: CorreoFicha[] }> {
  const secciones = seccionesPermitidas(q), defs = CORREOS.filter((c) => secciones.includes(c.seccion));
  const fs = await filas(defs.map((d) => d.clave));
  const correos = await Promise.all(defs.map(async (d): Promise<CorreoFicha> => {
    const mias = fs.filter((f) => f.clave === d.clave), pub = mias.find((f) => f.estado === 'publicada') ?? null;
    const bor = mias.find((f) => f.estado === 'borrador' && f.version > (pub?.version ?? 0)) ?? null;
    return { clave: d.clave, publicada: version(pub), borrador: version(bor), hoy: await correoHoy(d.clave) };
  }));
  return { secciones, correos };
}

const log = (q: Quien, accion: string, desc: string, p: Peticion, ref: number, antes?: unknown, nuevos?: unknown) =>
  registrarLog(q.uid, accion, 'documentos', desc, p, { referencia: ref, antes, nuevos });

/** Guarda el borrador (lo crea encima de la publicada si no hay). */
export async function guardar(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const clave = exigirClave(q, i.clave), c = contenidoValido(i.contenido), def = defCorreo(clave)!;
  const fs = await filas([clave]), pub = fs.find((f) => f.estado === 'publicada');
  const bor = fs.find((f) => f.estado === 'borrador' && f.version > (pub?.version ?? 0));
  if (bor) {
    await ej(`UPDATE documentos.plantillas SET contenido = :c::jsonb, actualizado_por = :u WHERE id = :id`, { c: JSON.stringify(c), u: q.uid, id: bor.id });
    await log(q, 'editar_plantilla_correo', `Correo «${def.etiqueta}» (v${bor.version}, borrador)`, p, bor.id, bor.contenido, c);
    return { ok: true as const, msg: 'Borrador guardado.' };
  }
  const v = (fs[0]?.version ?? 0) + 1;
  const n = await uno<{ id: number }>(`INSERT INTO documentos.plantillas (tipo, clave, idioma, nombre, version, contenido, creado_por, actualizado_por)
    VALUES ('correo', :clave, 'es', :nombre, :v, :c::jsonb, :u, :u) RETURNING id::int`, { clave, nombre: `Correo · ${def.etiqueta}`, v, c: JSON.stringify(c), u: q.uid });
  await log(q, 'crear_plantilla_correo', `Correo «${def.etiqueta}» (v${v}, borrador)`, p, n!.id, undefined, c);
  return { ok: true as const, msg: 'Borrador guardado.' };
}

/** Publica el borrador: desde ese momento el módulo manda este correo. */
export async function publicar(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const clave = exigirClave(q, i.clave), def = defCorreo(clave)!;
  const fs = await filas([clave]), pub = fs.find((f) => f.estado === 'publicada');
  const bor = fs.find((f) => f.estado === 'borrador' && f.version > (pub?.version ?? 0));
  if (!bor) throw new HttpError(409, 'No hay cambios por publicar: guarda el borrador primero.', 'sin_borrador');
  contenidoValido(bor.contenido);
  await tx(async (cx) => {
    if (pub) await ej(`UPDATE documentos.plantillas SET estado = 'borrador', actualizado_por = :u WHERE id = :id`, { id: pub.id, u: q.uid }, cx);
    await ej(`UPDATE documentos.plantillas SET estado = 'publicada', actualizado_por = :u WHERE id = :id`, { id: bor.id, u: q.uid }, cx);
  });
  await log(q, 'publicar_plantilla_correo', `Correo «${def.etiqueta}» v${bor.version} publicado`, p, bor.id, pub?.contenido, bor.contenido);
  return { ok: true as const, msg: 'Correo publicado: los próximos envíos salen con este texto.' };
}

/** Descarta el borrador y vuelve a lo publicado (o al texto de hoy). */
export async function descartar(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const clave = exigirClave(q, i.clave), def = defCorreo(clave)!;
  const fs = await filas([clave]), pub = fs.find((f) => f.estado === 'publicada');
  const bor = fs.find((f) => f.estado === 'borrador' && f.version > (pub?.version ?? 0));
  if (!bor) return { ok: true as const, msg: 'No había borrador.' };
  await ej(`UPDATE documentos.plantillas SET deleted_at = now(), actualizado_por = :u WHERE id = :id`, { id: bor.id, u: q.uid });
  await log(q, 'descartar_plantilla_correo', `Correo «${def.etiqueta}» v${bor.version}: borrador descartado`, p, bor.id, bor.contenido);
  return { ok: true as const, msg: 'Borrador descartado.' };
}

/** «Enviarme una prueba»: el correo con datos ficticios, solo al correo de quien lo pide. */
export async function prueba(q: Quien, i: Record<string, unknown>, p: Peticion) {
  const clave = exigirClave(q, i.clave), c = contenidoValido(i.contenido), def = defCorreo(clave)!;
  const u = await uno<{ email: string | null; nombre: string | null }>(`SELECT email, nombre FROM seguridad.usuarios WHERE id = :uid AND deleted_at IS NULL`, { uid: q.uid });
  const para = (u?.email ?? '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(para)) throw new HttpError(422, 'Tu usuario no tiene un correo válido. Agrégalo en Mi perfil.', 'email');
  if (!(await permitir(`prueba_correo:${q.uid}`, 10, 3600))) throw new HttpError(429, 'Enviaste 10 pruebas en la última hora. Espera un poco.', 'limite');
  const marca = await marcaCorreo(), d = dibujarCorreo(def, c, datosVistaCorreo(def, marca), { marca, anexo: anexoEjemplo(def.clave) });
  const r = await correo(para, u?.nombre ?? '', `[Prueba] ${d.asunto}`, d.html, d.texto);
  await log(q, 'prueba_plantilla_correo', `Prueba del correo «${def.etiqueta}» a ${para}: ${r.ok ? 'OK' : `FALLÓ — ${r.error ?? 'error'}`}`, p, 0);
  if (!r.ok) throw new HttpError(422, `No se pudo enviar la prueba: ${r.error ?? 'error'}`, 'envio');
  return { ok: true as const, msg: `Prueba enviada a ${para}.` };
}
