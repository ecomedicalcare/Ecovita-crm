import { despacharLuego } from '../avisos/eventos';
import { avisarCorreccion } from '../avisos/eventos-ponche';
import { NOMBRE_MARCA, revisarAjusteSchema, revisarDispositivoSchema, type AjusteFila } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { idDe, validar, type Quien } from '../nomina/comun';
import { exigirPonche } from './comun';

/**
 * Revisiones del ponche (pon-2a, D4, D9, D12): correcciones, teléfonos nuevos y marcas hechas sin internet. La marca
 * original nunca se toca: aprobar una corrección agrega una marca «ajuste» que la reemplaza, con quién y por qué.
 */
const HORA = (c: string) => `to_char(${c} AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD"T"HH24:MI')`;
export const SQL_AJUSTES = `SELECT a.id::int, a.empleado_id::int, e.nombres || ' ' || e.apellidos AS nombre, a.tipo, ${HORA('a.hora')} AS hora,
    a.motivo, a.estado, ${HORA('a.pedido_en')} AS pedido_en, ${HORA('m.hora')} AS marca_hora, a.nota, a.pedido_por = :uid AS suyo
  FROM nomina.ajustes_marca a JOIN nomina.empleados e ON e.id = a.empleado_id LEFT JOIN nomina.marcas m ON m.id = a.marca_id`;

/** Las correcciones de la persona en los últimos 30 días. */
export const misAjustes = (empleado: number, uid: number) =>
  sel<AjusteFila>(`${SQL_AJUSTES} WHERE a.empleado_id = :e AND a.pedido_en > now() - interval '30 days' ORDER BY a.pedido_en DESC LIMIT 20`, { e: empleado, uid });

export async function revisarAjuste(q: Quien, i: unknown, p: Peticion) {
  exigirPonche(q);
  const r = validar(revisarAjusteSchema, i);
  return tx(async (c) => {
    const a = await uno<{ empleado_id: number; marca_id: number | null; tipo: keyof typeof NOMBRE_MARCA; estado: string; pedido_por: number; nombre: string; usuario_id: number | null }>(
      `SELECT a.empleado_id::int, a.marca_id::int, a.tipo, a.estado, a.pedido_por::int, e.nombres || ' ' || e.apellidos AS nombre, e.usuario_id::int
       FROM nomina.ajustes_marca a JOIN nomina.empleados e ON e.id = a.empleado_id WHERE a.id = :id FOR UPDATE OF a`, { id: r.id }, c);
    if (!a) throw new HttpError(404, 'Esa corrección no existe.', 'id');
    if (a.estado !== 'pendiente') throw new HttpError(409, 'Esa corrección ya fue revisada.', 'estado');
    // Nadie aprueba lo suyo: ni lo que pidió ni sus propias marcas
    if (a.pedido_por === q.uid || a.usuario_id === q.uid) throw new HttpError(403, 'Otra persona tiene que revisar tus correcciones.', 'id');
    const estado = r.aprobar ? 'aprobado' : 'rechazado';
    await ej(`UPDATE nomina.ajustes_marca SET estado = :s, revisado_por = :u, revisado_en = now(), nota = :n WHERE id = :id`,
      { s: estado, u: q.uid, n: r.nota ?? null, id: r.id }, c);
    if (r.aprobar) await ej(`INSERT INTO nomina.marcas (empleado_id, tipo, hora, origen, ajuste_id, reemplaza_id, usuario_id)
      SELECT empleado_id, tipo, hora, 'ajuste', id, marca_id, :u FROM nomina.ajustes_marca WHERE id = :id`, { u: q.uid, id: r.id }, c);
    if (r.aprobar) await avisarCorreccion(c, r.id, a.nombre, a.tipo, q.uid); // av-5
    await registrarLog(q.uid, r.aprobar ? 'aprobar_correccion' : 'rechazar_correccion', 'ponche',
      `${r.aprobar ? 'Aprobó' : 'Rechazó'} la corrección de ${NOMBRE_MARCA[a.tipo].toLowerCase()} de ${a.nombre}`, p, { referencia: r.id });
    return { mensaje: r.aprobar ? 'Corrección aprobada: la marca quedó agregada.' : 'Corrección rechazada.' };
  }).then((x) => { despacharLuego(); return x; });
}

/** Aprobar un teléfono nuevo revoca el anterior: cada persona marca con uno solo (D4). */
export async function revisarDispositivo(q: Quien, i: unknown, p: Peticion) {
  exigirPonche(q);
  const { id, aprobar } = validar(revisarDispositivoSchema, i);
  return tx(async (c) => {
    const d = await uno<{ empleado_id: number; estado: string; nombre: string; usuario_id: number | null }>(`SELECT d.empleado_id::int, d.estado,
      e.nombres || ' ' || e.apellidos AS nombre, e.usuario_id::int FROM nomina.dispositivos_ponche d JOIN nomina.empleados e ON e.id = d.empleado_id
      WHERE d.id = :id FOR UPDATE OF d`, { id }, c);
    if (!d) throw new HttpError(404, 'Ese teléfono no existe.', 'id');
    if (d.estado !== 'pendiente') throw new HttpError(409, 'Ese teléfono ya fue revisado.', 'estado');
    if (d.usuario_id === q.uid) throw new HttpError(403, 'Otra persona tiene que aprobar tu teléfono.', 'id');
    if (aprobar) await ej(`UPDATE nomina.dispositivos_ponche SET estado = 'revocado', revisado_por = :u, revisado_en = now()
      WHERE empleado_id = :e AND estado = 'aprobado'`, { u: q.uid, e: d.empleado_id }, c);
    await ej(`UPDATE nomina.dispositivos_ponche SET estado = :s, revisado_por = :u, revisado_en = now() WHERE id = :id`,
      { s: aprobar ? 'aprobado' : 'rechazado', u: q.uid, id }, c);
    await registrarLog(q.uid, aprobar ? 'aprobar_telefono' : 'rechazar_telefono', 'ponche', `${aprobar ? 'Aprobó' : 'Rechazó'} el teléfono nuevo de ${d.nombre}`, p, { referencia: id });
    return { mensaje: aprobar ? 'Teléfono aprobado: el anterior ya no marca.' : 'Teléfono rechazado.' };
  });
}

/** Las marcas hechas sin internet se dan por revisadas (D9). */
export async function revisarMarca(q: Quien, i: unknown, p: Peticion) {
  exigirPonche(q);
  const id = idDe((i as { id?: unknown })?.id);
  const m = await uno<{ empleado_id: number; usuario_id: number | null }>(`SELECT m.empleado_id::int, e.usuario_id::int FROM nomina.marcas m
    JOIN nomina.empleados e ON e.id = m.empleado_id WHERE m.id = :id`, { id });
  if (!m) throw new HttpError(404, 'Esa marca no existe.', 'id');
  if (m.usuario_id === q.uid) throw new HttpError(403, 'Otra persona tiene que revisar tus marcas.', 'id');
  const n = await ej(`UPDATE nomina.marcas SET revisada_por = :u, revisada_en = now() WHERE id = :id AND revisada_en IS NULL`, { u: q.uid, id });
  if (n) await registrarLog(q.uid, 'revisar_marca', 'ponche', `Dio por buena una marca hecha sin internet`, p, { referencia: id });
  return { mensaje: 'Marca revisada.' };
}

