import { apiMarcasSchema, type CodigoFila, type DatosRelojes, type RelojFila, type SinDuenoFila } from '@ecovita/shared';
import { HttpError, json } from '@/lib/http';
import { permitir } from '@/lib/limites';
import { ej, sel, uno } from '@/lib/pg';
import { peticionDe } from '../acceso/peticion';
import { puede, validar, type Quien } from '../nomina/comun';
import { registrarLog } from '../perfil/registro';
import { huellaDe } from './comun';
import { COLUMNAS_RELOJ, ingresarMarcas, type RelojDb } from './reloj-ingresar';

/** Lecturas de Parámetros › Relojes (pon-3a, R1, R2, R7) y la API genérica con la llave del reloj (R6). */
export async function verRelojes(q: Quien): Promise<DatosRelojes> {
  const relojes = await sel<RelojFila>(`SELECT r.id::int, r.nombre, r.sucursal_id::int, s.nombre AS sucursal, r.conexion, r.serie, r.marca, r.modelo,
      r.zona, r.usa_teclas, r.ip_permitida, r.activo, r.ultima_conexion, r.ultima_ip, r.desfase_seg, r.llave_huella IS NOT NULL AS tiene_llave, r.columnas,
      (SELECT count(*)::int FROM nomina.marcas m WHERE m.reloj_id = r.id
        AND m.hora >= (date_trunc('day', now() AT TIME ZONE 'America/Santo_Domingo') AT TIME ZONE 'America/Santo_Domingo')) AS marcas_hoy
    FROM nomina.relojes_ponche r JOIN finanzas.sucursales s ON s.id = r.sucursal_id
    WHERE r.deleted_at IS NULL ORDER BY r.nombre`, {});
  const codigos = await sel<CodigoFila>(`SELECT e.id::int AS empleado_id, e.nombres || ' ' || e.apellidos AS nombre, e.codigo_reloj AS general,
      coalesce((SELECT jsonb_object_agg(c.reloj_id::text, c.codigo) FROM nomina.reloj_codigos c WHERE c.empleado_id = e.id), '{}'::jsonb) AS propios
    FROM nomina.empleados e WHERE e.estado = 'activo' AND e.deleted_at IS NULL ORDER BY e.nombres, e.apellidos`, {});
  const sin_dueno = await sel<SinDuenoFila>(`SELECT d.reloj_id::int, r.nombre AS reloj, d.codigo, count(*)::int AS marcas, min(d.hora) AS primera, max(d.hora) AS ultima
    FROM nomina.marcas_sin_dueno d JOIN nomina.relojes_ponche r ON r.id = d.reloj_id
    WHERE d.resuelta_en IS NULL GROUP BY d.reloj_id, r.nombre, d.codigo ORDER BY max(d.hora) DESC LIMIT 200`, {});
  return { relojes, codigos, sin_dueno, editar: puede(q, 'puede_gestionar_ponche') };
}

/**
 * POST /api/reloj/marcas · la API genérica (R1): un programa intermedio o un reloj con webhook manda
 * `{ marcas: [{ codigo, hora, estado? }] }` con la cabecera `Authorization: Bearer <llave del reloj>`.
 */
export async function recibirApi(req: Request): Promise<Response> {
  const p = peticionDe(req);
  if (!(await permitir(`reloj-api:${p.ip}`, 120, 60))) throw new HttpError(429, 'Demasiadas llamadas: espera un minuto.', 'limite');
  const llave = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '').trim() || (req.headers.get('x-reloj-llave') ?? '').trim();
  const reloj = llave.length >= 20 ? await uno<RelojDb & { ip: string | null }>(`SELECT ${COLUMNAS_RELOJ}, ip_permitida AS ip FROM nomina.relojes_ponche
    WHERE llave_huella = :h AND conexion IN ('api', 'http') AND activo AND deleted_at IS NULL`, { h: huellaDe(llave) }) : undefined;
  if (!reloj || (reloj.ip && reloj.ip !== p.ip)) {
    if (await permitir(`reloj-api-rechazo:${p.ip}`, 1, 3600)) await registrarLog(0, 'reloj_rechazado', 'ponche', `Llamada a la API de relojes rechazada desde ${p.ip}`, p);
    throw new HttpError(401, 'Llave del reloj no válida.', 'llave');
  }
  const datos = validar(apiMarcasSchema, await req.json().catch(() => null));
  await ej(`UPDATE nomina.relojes_ponche SET ultima_conexion = now(), ultima_ip = :ip WHERE id = :id`, { ip: p.ip, id: reloj.id });
  return json(await ingresarMarcas(reloj, datos.marcas, 'vivo'), { headers: { 'Cache-Control': 'no-store' } });
}
