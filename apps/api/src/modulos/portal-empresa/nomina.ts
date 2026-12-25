import type { FilaNomina, NominaRecibida, PortalNominaEnviada } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { permitir } from '@/lib/limites';
import { ej, sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import type { QuienPortal } from './sesion';

/**
 * Nómina recibida (empresas-7, decisión de Carlos del 9-dic-2026): la empresa sube su nómina desde el portal (las filas
 * se leen del Excel en su navegador) y queda «recibida». La clínica la revisa en la ficha con la vista previa de siempre
 * (nuevos, cambios, bajas) y la aplica o la descarta. Nada cambia en Pacientes sin ese visto bueno.
 */
const FECHA = `to_char(x AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI')`;
const f = (col: string) => FECHA.replace('x', col);

export async function recibirNomina(q: QuienPortal, d: { archivo: string; filas: FilaNomina[] }, p: Peticion) {
  if (!(await permitir(`portal:nomina:${q.empresa}`, 10, 86400))) throw new HttpError(429, 'Ya se enviaron 10 nóminas hoy. Inténtalo mañana o comuníquese con la clínica.', 'limite');
  const r = await uno<{ id: number }>(`INSERT INTO ocupacional.nominas_recibidas (empresa_id, usuario_id, archivo, filas, total)
    VALUES (:e, :u, :a, :f::jsonb, :n) RETURNING id::int`, { e: q.empresa, u: q.usuario, a: d.archivo.slice(0, 200), f: JSON.stringify(d.filas), n: d.filas.length });
  await registrarLog(0, 'portal_nomina', 'portal', `${q.nombre} (${q.correo}) envió la nómina «${d.archivo || 'sin nombre'}» con ${d.filas.length} empleados`, p, { referencia: r!.id });
  return { ok: true, mensaje: `Recibimos la nómina con ${d.filas.length} ${d.filas.length === 1 ? 'empleado' : 'empleados'}. La clínica la revisa y te avisa si falta algo.` };
}

export const enviadasPortal = (q: QuienPortal) => sel<PortalNominaEnviada>(`SELECT id::int, archivo, total, estado, ${f('creado_en')} AS fecha
  FROM ocupacional.nominas_recibidas WHERE empresa_id = :e ORDER BY creado_en DESC LIMIT 10`, { e: q.empresa });

/** Ficha de la empresa: las nóminas enviadas por el portal, las por revisar primero. */
export const nominasRecibidas = (empresa: number) => sel<NominaRecibida>(`SELECT n.id::int, n.archivo, n.total, n.estado, ${f('n.creado_en')} AS fecha,
    coalesce(pu.nombre, '') AS por, ${f('n.revisado_en')} AS revisado, coalesce(u.nombre, u.usuario, '') AS revisado_por
  FROM ocupacional.nominas_recibidas n LEFT JOIN ocupacional.portal_usuarios pu ON pu.id = n.usuario_id
  LEFT JOIN seguridad.usuarios u ON u.id = n.revisado_por
 WHERE n.empresa_id = :e ORDER BY (n.estado = 'recibida') DESC, n.creado_en DESC LIMIT 20`, { e: empresa });

/** Las filas de una nómina por revisar, para la vista previa de la importación. */
export async function filasRecibida(empresa: number, id: number) {
  const n = await uno<{ archivo: string; filas: FilaNomina[] }>(`SELECT archivo, filas FROM ocupacional.nominas_recibidas
    WHERE id = :id AND empresa_id = :e AND estado = 'recibida'`, { id, e: empresa });
  if (!n) throw new HttpError(404, 'Esa nómina ya se revisó o no es de esta empresa.', 'no_encontrado');
  return { id, archivo: n.archivo, filas: n.filas };
}

/** Aplicada (después de importarla) o descartada. */
export async function cerrarRecibida(uid: number, empresa: number, id: number, estado: 'aplicada' | 'descartada', p: Peticion) {
  const n = await ej(`UPDATE ocupacional.nominas_recibidas SET estado = :s, revisado_por = :u, revisado_en = now()
    WHERE id = :id AND empresa_id = :e AND estado = 'recibida'`, { s: estado, u: uid, id, e: empresa });
  if (!n) throw new HttpError(409, 'Esa nómina ya se revisó.', 'ya_revisada');
  await registrarLog(uid, `nomina_recibida_${estado}`, 'empresas', `Marcó como ${estado} la nómina recibida por el portal (#${id})`, p, { referencia: empresa });
  return { ok: true };
}
