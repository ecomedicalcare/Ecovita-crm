import { createHash, randomBytes } from 'node:crypto';
import type { DatosPuentes, PuenteFila } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { permitir } from '@/lib/limites';
import { ej, sel, uno } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { registrarLog } from '../../perfil/registro';
import { err, exigir, id, log, puede, texto, type Entrada, type Quien } from '../comun';

/**
 * pacs-d1 (N2, Carlos 22-dic-2026): la clave del puente PACS. Una por puente, solo sirve para PACS, vence y se revoca
 * desde Configuración › PACS › Puente (si roban el mini PC se revoca al instante). Aquí solo se guarda su hash; la
 * clave se muestra UNA vez al crearla. Mismo patrón que los equipos del POS y los relojes de ponche.
 */
export const hashClave = (t: string) => createHash('sha256').update(t).digest('hex');
export interface PuenteDb { id: number; nombre: string }

/** La clave del puente: `Authorization: Bearer <clave>` (o `X-Puente-Clave`). */
export const claveDe = (req: Request) =>
  (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '').trim() || (req.headers.get('x-puente-clave') ?? '').trim();

/** El puente de esa clave: activo, sin borrar y sin vencer. Si no, 401 y un aviso en la bitácora (como mucho uno por hora e IP). */
export async function puenteDe(clave: string, p: Peticion, via: string): Promise<PuenteDb> {
  const r = clave.length >= 32 ? await uno<PuenteDb>(`UPDATE pacs.puentes SET ultima_conexion = now(), ultima_ip = :ip
      WHERE token_hash = :h AND estado = 'activo' AND deleted_at IS NULL AND (vence_el IS NULL OR vence_el >= current_date)
      RETURNING id::int, nombre`, { h: hashClave(clave), ip: p.ip }) : undefined;
  if (!r) {
    if (await permitir(`pacs-puente-rechazo:${p.ip}`, 1, 3600)) await registrarLog(0, 'pacs_puente_rechazado', 'pacs', `Llamada del puente PACS (${via}) rechazada desde ${p.ip}`, p);
    throw new HttpError(401, 'Clave del puente no válida, vencida o revocada.', 'clave');
  }
  return r;
}

const FILA = `SELECT id::int, nombre, estado, vence_el::text AS vence_el, ultima_conexion::text AS ultima_conexion, version, cola, cola_nube, ultimo_error,
  creado_en::text AS creado_en FROM pacs.puentes WHERE deleted_at IS NULL`;

export async function listarPuentes(q: Quien): Promise<DatosPuentes> {
  exigir(puede(q, 'puede_cfg_pacs'), 'No tienes permiso para ver el puente PACS.');
  const puentes = await sel<PuenteFila>(`${FILA} ORDER BY estado, creado_en DESC`, {});
  const n = await uno<{ s: number; e: number }>(`SELECT (SELECT count(*) FROM pacs.sin_asignar WHERE resuelta_en IS NULL)::int AS s,
    (SELECT count(*) FROM pacs.equipos WHERE deleted_at IS NULL AND activo)::int AS e`, {});
  return { puentes, sin_asignar: n?.s ?? 0, equipos: n?.e ?? 0 };
}

/** Crea un puente con su clave. Vence a los 12 meses por defecto (1 a 36). */
export async function crearPuente(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, 'puede_cfg_pacs'), 'No tienes permiso para crear la clave del puente PACS.');
  const nombre = texto(i.nombre, 60);
  if (nombre.length < 3) throw err('Ponle un nombre al puente (por ejemplo «Clínica principal»).', 400, 'nombre');
  const meses = Math.min(36, Math.max(1, Math.trunc(Number(i.meses) || 12)));
  const clave = `ecp_${randomBytes(32).toString('base64url')}`;
  const r = (await uno<{ id: number; vence_el: string }>(`INSERT INTO pacs.puentes (nombre, token_hash, vence_el, creado_por)
    VALUES (:n, :h, (current_date + make_interval(months => :m))::date, :u) RETURNING id::int, vence_el::text`, { n: nombre, h: hashClave(clave), m: meses, u: q.uid }))!;
  await log(q, 'pacs_puente_crear', `Creó la clave del puente PACS «${nombre}» (vence el ${r.vence_el})`, p, r.id);
  return { id: r.id, nombre, clave, vence_el: r.vence_el, msg: `Clave del puente «${nombre}» creada. Cópiala ahora: no se vuelve a mostrar.` };
}

export async function revocarPuente(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, 'puede_cfg_pacs'), 'No tienes permiso para revocar la clave del puente PACS.');
  const r = await uno<{ nombre: string }>(`UPDATE pacs.puentes SET estado = 'revocado', revocado_por = :u, revocado_en = now()
    WHERE id = :id AND estado = 'activo' AND deleted_at IS NULL RETURNING nombre`, { id: id(i.id), u: q.uid });
  if (!r) throw err('Ese puente no existe o su clave ya estaba revocada.', 404, 'no_encontrado');
  await ej(`INSERT INTO pacs.puente_eventos (puente_id, tipo, detalle) VALUES (:id, 'rechazo', 'Clave revocada desde Configuración')`, { id: id(i.id) });
  await log(q, 'pacs_puente_revocar', `Revocó la clave del puente PACS «${r.nombre}»`, p, id(i.id));
  return { ok: true, msg: `Clave del puente «${r.nombre}» revocada: ya no puede mandar ni recibir nada.` };
}
