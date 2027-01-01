import { idDe, ajustesRecepcionSchema, respuestaClinicaSchema, esSuperAdmin, type ConfigReserva, type PanelRecepcion } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, tx, uno } from '@/lib/pg';
import { cfgBool, cfgNum, cfgTexto, recargarConfig } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import type { Quien } from '../agenda/comun';
import { registrarLog } from '../perfil/registro';
import { configIa } from '../evaluaciones/ia';
import { INICIO_MES, topeMes } from '../ia/uso';
import { olvidarRespuestas } from './uso';

/** eco-8 · Configuración › Inteligencia › Asistente IA › Recepcionista. Apagada de fábrica. */
const SQL_USUARIOS = `SELECT id::int, coalesce(nullif(nombre, ''), usuario) AS nombre FROM seguridad.usuarios WHERE deleted_at IS NULL AND coalesce(activo, true)`;
/** La persona que recibe «Que me llamen», si sigue activa; 0 si no se ofrece. */
export async function quienRecibe(): Promise<number> {
  const id = await cfgNum('recepcion_usuario', 0, 0, 2_000_000_000);
  return id ? ((await uno<{ id: number }>(`${SQL_USUARIOS} AND id = :id`, { id }))?.id ?? 0) : 0;
}
export async function paraReserva(conVerificacion: boolean): Promise<ConfigReserva['recepcion']> {
  if (!(await cfgBool('recepcion_activa', false))) return null;
  return { saludo: (await cfgTexto('recepcion_saludo', '')).trim(), llamada: conVerificacion && (await quienRecibe()) > 0, ia: (await iaRecepcion()) !== null, citas: await citasEnChat() };
}
/** Ronda 5 · ¿Se reserva, cambia y cancela sin salir del chat? */
export const citasEnChat = () => cfgBool('recepcion_citas', false);

/** La IA que interpreta, si está encendida y tiene clave. */
export async function iaRecepcion() {
  if (!(await cfgBool('recepcion_ia', false))) return null;
  const c = await configIa();
  return c.clave ? c : null;
}

export async function leerPanel(reservaDisponible: boolean): Promise<PanelRecepcion> {
  const [activa, saludo, usuario_id, usuarios, r, pendientes, respuestas, serie, ia, c, tope, g, citas] = await Promise.all([
    cfgBool('recepcion_activa', false), cfgTexto('recepcion_saludo', ''), quienRecibe(), sel<{ id: number; nombre: string }>(`${SQL_USUARIOS} ORDER BY 2`),
    uno<Record<string, number>>(`SELECT count(*) FILTER (WHERE tipo NOT IN ('mensaje', 'reserva'))::int AS preguntas, count(*) FILTER (WHERE tipo = 'reserva')::int AS reservas,
        count(*) FILTER (WHERE tipo = 'mensaje')::int AS mensajes, count(*) FILTER (WHERE tipo = 'emergencia')::int AS emergencias, count(*) FILTER (WHERE con_ia)::int AS entendidas
      FROM sistema.recepcion_uso WHERE creado_en >= now() - interval '30 days'`),
    sel<PanelRecepcion['pendientes'][number]>(`SELECT clave, (array_agg(pregunta ORDER BY id DESC))[1] AS pregunta, count(*)::int AS veces, to_char(max(creado_en), 'YYYY-MM-DD HH24:MI') AS ultima
      FROM sistema.recepcion_uso WHERE clave IS NOT NULL AND atendida_en IS NULL AND creado_en >= now() - interval '90 days' GROUP BY clave ORDER BY veces DESC, max(id) DESC LIMIT 100`),
    sel<PanelRecepcion['respuestas'][number]>('SELECT id::int, pregunta, respuesta FROM sistema.recepcion_respuestas WHERE deleted_at IS NULL ORDER BY id DESC LIMIT 300'),
    // Tanda L (auditoría de la Agenda, 29-dic-2026): los últimos 30 días, día por día, para la gráfica 2D · 3D
    sel<PanelRecepcion['serie'][number]>(`SELECT to_char(d, 'YYYY-MM-DD') AS dia,
        count(u.id) FILTER (WHERE u.tipo NOT IN ('mensaje', 'reserva'))::int AS preguntas, count(u.id) FILTER (WHERE u.tipo = 'reserva')::int AS reservas,
        count(u.id) FILTER (WHERE u.tipo = 'mensaje')::int AS llamadas
      FROM generate_series((now() AT TIME ZONE 'America/Santo_Domingo')::date - 29, (now() AT TIME ZONE 'America/Santo_Domingo')::date, interval '1 day') d
      LEFT JOIN sistema.recepcion_uso u ON (u.creado_en AT TIME ZONE 'America/Santo_Domingo')::date = d::date GROUP BY d ORDER BY d`),
    cfgBool('recepcion_ia', false), configIa(), topeMes('recepcion'),
    uno<{ n: string }>(`SELECT coalesce(sum(costo_usd), 0) AS n FROM sistema.eco_ia_uso WHERE modulo = 'recepcion' AND creado_en >= ${INICIO_MES}`), citasEnChat(),
  ]);
  return { activa, saludo, usuario_id, ia, citas, con_ia: !!c.clave, tope, gastado: Number(g?.n ?? 0), entendidas: r?.entendidas ?? 0, reserva_disponible: reservaDisponible, usuarios, pendientes, respuestas, serie,
    resumen: { preguntas: r?.preguntas ?? 0, reservas: r?.reservas ?? 0, mensajes: r?.mensajes ?? 0, emergencias: r?.emergencias ?? 0 } };
}

export const soloSuper = (q: Quien) => { if (!esSuperAdmin(q.claims.rol)) throw new HttpError(403, 'Solo el superadministrador puede cambiar la recepcionista.', 'sin_permiso'); };
export const leer = <T>(r: { success: true; data: T } | { success: false; error: { issues: { message: string; path: PropertyKey[] }[] } }): T => {
  if (!r.success) throw new HttpError(422, r.error.issues[0]?.message ?? 'Revisa los datos.', String(r.error.issues[0]?.path[0] ?? 'datos'));
  return r.data;
};

export async function guardarAjustes(q: Quien, cuerpo: unknown, p: Peticion) {
  soloSuper(q);
  const i = leer(ajustesRecepcionSchema.safeParse(cuerpo));
  if (i.usuario_id && !(await uno(`${SQL_USUARIOS} AND id = :id`, { id: i.usuario_id }))) throw new HttpError(422, 'Elige una persona de la lista.', 'usuario_id');
  if (i.ia && !(await configIa()).clave) throw new HttpError(422, 'Falta la clave de una IA. Ponla en Configuración › IA y APIs.', 'ia');
  const v: Record<string, string> = { recepcion_citas: i.citas ? '1' : '0', recepcion_ia: i.ia ? '1' : '0', recepcion_activa: i.activa ? '1' : '0', recepcion_saludo: i.saludo, recepcion_usuario: String(i.usuario_id) };
  await tx(async (t) => {
    for (const [k, x] of Object.entries(v)) await ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en) VALUES (:k, :x, 'string', 'recepcion', now())
      ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now()`, { k, x }, t);
  });
  recargarConfig();
  await registrarLog(q.uid, 'editar', 'configuracion', `Recepcionista en línea ${i.activa ? 'encendida' : 'apagada'}, frases libres con IA ${i.ia ? 'encendidas' : 'apagadas'}, citas en el chat ${i.citas ? 'encendidas' : 'apagadas'}`, p, { nuevos: { ...i } });
  return { ok: true, mensaje: i.activa ? 'Guardado. La recepcionista aparece en la página de reservas en unos minutos.' : 'Guardado. La recepcionista está apagada.' };
}

/** Escribe o cambia una respuesta de la clínica; si venía de una pregunta sin contestar, queda atendida. */
export async function guardarRespuesta(q: Quien, cuerpo: unknown, p: Peticion) {
  soloSuper(q);
  const i = leer(respuestaClinicaSchema.safeParse(cuerpo));
  const id = await tx(async (c) => {
    const f = i.id
      ? await uno<{ id: number }>('UPDATE sistema.recepcion_respuestas SET pregunta = :p, respuesta = :r, actualizado_en = now() WHERE id = :id AND deleted_at IS NULL RETURNING id', { id: i.id, p: i.pregunta, r: i.respuesta }, c)
      : await uno<{ id: number }>('INSERT INTO sistema.recepcion_respuestas (pregunta, respuesta, creado_por) VALUES (:p, :r, :u) RETURNING id', { p: i.pregunta, r: i.respuesta, u: q.uid }, c);
    if (!f) throw new HttpError(404, 'Esa respuesta ya no está. Actualiza la lista.', 'id');
    if (i.clave) await ej('UPDATE sistema.recepcion_uso SET atendida_en = now() WHERE clave = :k AND atendida_en IS NULL', { k: i.clave }, c);
    return Number(f.id);
  });
  olvidarRespuestas();
  await registrarLog(q.uid, i.id ? 'editar' : 'crear', 'configuracion', `Recepcionista: respuesta #${id}`, p, { nuevos: { pregunta: i.pregunta, respuesta: i.respuesta }, referencia: id });
  return { ok: true, mensaje: 'Listo: la recepcionista ya contesta eso.' };
}

export async function quitarRespuesta(q: Quien, cuerpo: unknown, p: Peticion) {
  soloSuper(q);
  const id = idDe((cuerpo as { id?: unknown })?.id);
  if (!(await ej('UPDATE sistema.recepcion_respuestas SET deleted_at = now() WHERE id = :id AND deleted_at IS NULL', { id }))) throw new HttpError(404, 'Esa respuesta ya no está.', 'id');
  olvidarRespuestas();
  await registrarLog(q.uid, 'eliminar', 'configuracion', `Recepcionista: se quitó la respuesta #${id}`, p, { referencia: id });
  return { ok: true, mensaje: 'Respuesta quitada.' };
}

export async function descartarPregunta(q: Quien, cuerpo: unknown, p: Peticion) {
  soloSuper(q);
  const k = String((cuerpo as { clave?: unknown })?.clave ?? '').slice(0, 200);
  if (!(await ej('UPDATE sistema.recepcion_uso SET atendida_en = now() WHERE clave = :k AND atendida_en IS NULL', { k }))) throw new HttpError(404, 'Esa pregunta ya se atendió. Actualiza la lista.', 'clave');
  await registrarLog(q.uid, 'editar', 'configuracion', 'Recepcionista: se descartó una pregunta sin respuesta', p);
  return { ok: true, mensaje: 'Pregunta descartada.' };
}
