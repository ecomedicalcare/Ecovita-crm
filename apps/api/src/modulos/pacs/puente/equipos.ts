import { AE_TITLE_RE, MODALIDADES_PACS, type DatosEquipos, type EquipoPacs } from '@ecovita/shared';
import { uno, sel } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { reprocesarEquipo } from './bandeja';
import { err, exigir, id, log, puede, texto, type Entrada, type Quien } from '../comun';

/**
 * pacs-d2 (Carlos 22-dic-2026: «debería tener una configuración para que cualquier equipo pueda conectarse»).
 * Alta de los equipos de imágenes de cualquier marca: basta su nombre, modalidad y AE Title (el nombre DICOM con que
 * se presenta). Solo las imágenes de un equipo dado de alta entran directo al estudio (P0); las de un AE Title nuevo
 * esperan en la bandeja y aparecen aquí como «sin dar de alta» para darlo de alta de un toque.
 */
const FILA = `SELECT eq.id::int, eq.nombre, eq.modalidad, eq.ae_title, eq.ip, eq.con_lista, eq.activo,
  (SELECT max(a.creado_en)::text FROM pacs.archivos a WHERE a.equipo_id = eq.id) AS ultima_imagen
  FROM pacs.equipos eq WHERE eq.deleted_at IS NULL`;

export async function listarEquipos(q: Quien): Promise<DatosEquipos> {
  exigir(puede(q, 'puede_cfg_pacs'), 'No tienes permiso para ver los equipos PACS.');
  const equipos = await sel<EquipoPacs>(`${FILA} ORDER BY eq.activo DESC, eq.nombre`, {});
  const sin_alta = await sel<DatosEquipos['sin_alta'][number]>(`SELECT upper(s.estacion_ae) AS ae_title, max(s.modalidad) AS modalidad,
      count(*)::int AS imagenes, max(s.recibida_en)::text AS ultima
    FROM pacs.sin_asignar s WHERE s.resuelta_en IS NULL AND s.motivo = 'equipo_desconocido' AND coalesce(s.estacion_ae, '') <> ''
      AND NOT EXISTS (SELECT 1 FROM pacs.equipos eq WHERE eq.deleted_at IS NULL AND upper(eq.ae_title) = upper(s.estacion_ae))
    GROUP BY upper(s.estacion_ae) ORDER BY max(s.recibida_en) DESC LIMIT 20`, {});
  return { equipos, sin_alta };
}

/** Crea o cambia un equipo. El AE Title no puede repetirse entre los vigentes (índice equipos_ae_title_uq). */
export async function guardarEquipo(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, 'puede_cfg_pacs'), 'No tienes permiso para dar de alta equipos PACS.');
  const nombre = texto(i.nombre, 80), ae = texto(i.ae_title, 64).toUpperCase(), modalidad = texto(i.modalidad, 8).toUpperCase();
  const ip = texto(i.ip, 45) || null, eid = id(i.id);
  if (nombre.length < 2) throw err('Ponle un nombre al equipo (por ejemplo «Ecógrafo SonoScape E2»).', 400, 'nombre');
  if (!AE_TITLE_RE.test(ae)) throw err('El AE Title lleva de 1 a 16 letras, números, espacios, puntos o guiones. Está en el menú DICOM del equipo.', 400, 'ae_title');
  if (!(MODALIDADES_PACS as readonly string[]).includes(modalidad)) throw err('Elige la modalidad del equipo.', 400, 'modalidad');
  if (ip && !/^[0-9a-fA-F:.]{3,45}$/.test(ip)) throw err('La IP no es válida (por ejemplo 192.168.1.50).', 400, 'ip');
  const repetido = await uno<{ nombre: string }>(`SELECT nombre FROM pacs.equipos WHERE deleted_at IS NULL AND upper(ae_title) = :ae AND id <> :id`, { ae, id: eid });
  if (repetido) throw err(`El AE Title ${ae} ya es de «${repetido.nombre}». Cada equipo necesita uno distinto.`, 409, 'ae_title');
  const v = { n: nombre, m: modalidad, ae, ip, l: i.con_lista !== false, a: i.activo !== false, u: q.uid, id: eid };
  const r = eid
    ? await uno<{ id: number }>(`UPDATE pacs.equipos SET nombre = :n, modalidad = :m, ae_title = :ae, ip = :ip, con_lista = :l, activo = :a,
        actualizado_en = now() WHERE id = :id AND deleted_at IS NULL RETURNING id::int`, v)
    : await uno<{ id: number }>(`INSERT INTO pacs.equipos (nombre, modalidad, ae_title, ip, con_lista, activo, creado_por)
        VALUES (:n, :m, :ae, :ip, :l, :a, :u) RETURNING id::int`, v);
  if (!r) throw err('Ese equipo no existe.', 404, 'no_encontrado');
  await log(q, eid ? 'pacs_equipo_editar' : 'pacs_equipo_crear', `${eid ? 'Cambió' : 'Dio de alta'} el equipo PACS «${nombre}» (AE ${ae})`, p, r.id);
  const unidas = v.a ? await reprocesarEquipo(r.id, ae, p, q.uid) : 0;
  const extra = unidas ? ` Entraron solas ${unidas} ${unidas === 1 ? 'imagen que esperaba' : 'imágenes que esperaban'}.` : '';
  return { id: r.id, unidas, msg: (eid ? `Equipo «${nombre}» guardado.` : `Equipo «${nombre}» dado de alta: sus imágenes ya entran solas al estudio.`) + extra };
}

/** Quita un equipo (borrado suave): sus imágenes ya recibidas se quedan; las nuevas irán a la bandeja. */
export async function borrarEquipo(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, 'puede_cfg_pacs'), 'No tienes permiso para quitar equipos PACS.');
  const r = await uno<{ nombre: string }>(`UPDATE pacs.equipos SET deleted_at = now() WHERE id = :id AND deleted_at IS NULL RETURNING nombre`, { id: id(i.id) });
  if (!r) throw err('Ese equipo no existe o ya se había quitado.', 404, 'no_encontrado');
  await log(q, 'pacs_equipo_borrar', `Quitó el equipo PACS «${r.nombre}»`, p, id(i.id));
  return { ok: true, msg: `Equipo «${r.nombre}» quitado.` };
}
