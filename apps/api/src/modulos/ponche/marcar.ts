import { HORAS_FUERA_LINEA, NOMBRE_MARCA, PRECISION_MAXIMA_M, ajusteSchema, distanciaM, marcarSchema, permitidas,
  type MiPonche } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { validar, type Quien } from '../nomina/comun';
import { ahoraRD, asignaciones, empleadoDe, exigirEmpleado, huellaDe, jornadaEn } from './comun';
import { misAjustes } from './ajustes';
import { registrarMarca, ultimaAbierta } from './registrar';

/**
 * Marcar desde el teléfono (pon-2a, D4, D6, D8, D9): solo la persona misma, con su único teléfono aprobado, dentro de la
 * geocerca de su sede y en el orden de la jornada. La hora es la del servidor, salvo la marca hecha sin internet.
 */
type Disp = { id: number; estado: string };
async function dispositivo(empleado: number, llave: string | null): Promise<Disp | null> {
  if (!llave) return null;
  return (await uno<Disp>(`SELECT id::int, estado FROM nomina.dispositivos_ponche WHERE empleado_id = :e AND huella = :h
    ORDER BY (estado = 'aprobado') DESC, id DESC LIMIT 1`, { e: empleado, h: huellaDe(llave) })) ?? null;
}

/** Las sedes donde se puede marcar: la del turno o, sin sede asignada, cualquiera con ubicación. */
const sedesConUbicacion = (asignada: number | null | undefined) => sel<{ id: number; nombre: string; lat: number; lng: number; radio_m: number }>(
  `SELECT id::int, nombre, lat::float8 AS lat, lng::float8 AS lng, radio_m
    FROM finanzas.sucursales WHERE deleted_at IS NULL AND activo AND lat IS NOT NULL AND lng IS NOT NULL ${asignada ? 'AND id = :s' : ''}`, { s: asignada ?? 0 });

export async function miPonche(q: Quien, llave: string | null): Promise<MiPonche> {
  const e = await empleadoDe(q.uid);
  if (!e) return { empleado: null, sede: null, turno: null, hoy: null, permitidas: [], marcas: [], dispositivo: 'nuevo', ajustes: [], pin: false, sin_ubicacion: false };
  const { fecha } = ahoraRD();
  const [[a], d, marcas, ajustes, pin] = await Promise.all([asignaciones(fecha, e.id), dispositivo(e.id, llave),
    sel<MiPonche['marcas'][number]>(`SELECT id::int, tipo, to_char(hora AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD"T"HH24:MI') AS hora, origen
      FROM nomina.marcas WHERE empleado_id = :e AND hora > now() - interval '26 hours' ORDER BY hora`, { e: e.id }),
    misAjustes(e.id, q.uid), uno<{ si: boolean }>(`SELECT pin_hash IS NOT NULL AS si FROM nomina.empleados WHERE id = :e`, { e: e.id })]);
  const sede = a?.sucursal_id ? await uno<NonNullable<MiPonche['sede']>>(`SELECT nombre, lat::float8 AS lat, lng::float8 AS lng, radio_m
    FROM finanzas.sucursales WHERE id = :s`, { s: a.sucursal_id }) ?? null : null;
  // hon-4c2b (BTN-007): sin sede con ubicación no se puede marcar; se avisa antes de tocar el botón
  const sin_ubicacion = !(await sedesConUbicacion(a?.sucursal_id)).length;
  return {
    empleado: e, sede, turno: a?.turno ?? null, hoy: jornadaEn(a, fecha), permitidas: permitidas(await ultimaAbierta(e.id, Date.now())), marcas, ajustes, pin: !!pin?.si, sin_ubicacion,
    dispositivo: d?.estado === 'aprobado' ? 'aprobado' : d?.estado === 'pendiente' ? 'pendiente' : d?.estado === 'rechazado' ? 'rechazado' : 'nuevo',
  };
}

/** D4: el primer teléfono se aprueba solo; otro queda pendiente para RR. HH. */
async function exigirDispositivo(e: { id: number; nombre: string }, llave: string, nombre: string | null, p: Peticion): Promise<number> {
  const d = await dispositivo(e.id, llave);
  if (d?.estado === 'aprobado') return d.id;
  if (d?.estado === 'pendiente') throw new HttpError(403, 'Este teléfono espera la aprobación de RR. HH. para marcar.', 'dispositivo');
  if (d?.estado === 'rechazado') throw new HttpError(403, 'RR. HH. no aprobó este teléfono para marcar.', 'dispositivo');
  const hay = await uno(`SELECT 1 FROM nomina.dispositivos_ponche WHERE empleado_id = :e AND estado = 'aprobado'`, { e: e.id });
  const r = await uno<{ id: number }>(`INSERT INTO nomina.dispositivos_ponche (empleado_id, huella, nombre, estado) VALUES (:e, :h, :n, :s) RETURNING id::int`,
    { e: e.id, h: huellaDe(llave), n: nombre, s: hay ? 'pendiente' : 'aprobado' });
  await registrarLog(0, 'dispositivo', 'ponche', `${e.nombre} ${hay ? 'pidió cambiar' : 'registró'} su teléfono para marcar`, p, { referencia: e.id });
  if (hay) throw new HttpError(403, 'Este teléfono es nuevo: RR. HH. tiene que aprobarlo antes de que puedas marcar con él.', 'dispositivo');
  return r!.id;
}

export async function marcar(q: Quien, i: unknown, p: Peticion) {
  const e = await exigirEmpleado(q.uid);
  const m = validar(marcarSchema, i);
  const disp = await exigirDispositivo(e, m.dispositivo, m.nombre_dispositivo, p);
  const ahora = Date.now();
  const hora = m.fuera_linea ? Date.parse(m.hora_equipo!) : ahora;
  if (hora > ahora + 5 * 60_000) throw new HttpError(400, 'La hora del teléfono está adelantada: ajústala y vuelve a marcar.', 'hora_equipo');
  if (hora < ahora - HORAS_FUERA_LINEA * 3_600_000) throw new HttpError(400, `Esta marca tiene más de ${HORAS_FUERA_LINEA} horas: pide una corrección.`, 'hora_equipo');
  if (m.precision_m > PRECISION_MAXIMA_M) throw new HttpError(422, `La ubicación es imprecisa (±${Math.round(m.precision_m)} m): sal a un lugar abierto y vuelve a intentarlo.`, 'precision_m');
  // La sede del turno; sin sede asignada, la más cercana que tenga ubicación
  const [a] = await asignaciones(ahoraRD(new Date(hora)).fecha, e.id);
  const sedes = await sedesConUbicacion(a?.sucursal_id);
  if (!sedes.length) throw new HttpError(409, 'Tu sede todavía no tiene ubicación para marcar: avísale a RR. HH.', 'sede');
  const sede = sedes.map((s) => ({ ...s, d: distanciaM(m, s) })).sort((x, y) => x.d - y.d)[0]!;
  if (sede.d > sede.radio_m) throw new HttpError(403, `Estás a ${sede.d.toLocaleString('es-DO')} m de ${sede.nombre}: solo se marca dentro de ${sede.radio_m} m.`, 'geocerca');
  return registrarMarca({ empleado_id: e.id, tipo: m.tipo, hora, hora_equipo: m.hora_equipo, origen: 'movil', dispositivo_id: disp, sucursal_id: sede.id,
    lat: m.lat, lng: m.lng, distancia_m: sede.d, precision_m: Math.round(m.precision_m), foto: m.foto, fuera_linea: m.fuera_linea, ip: p.ip, usuario_id: q.uid });
}

/** D12: la persona pide corregir una marca olvidada o mala; la aprueba otra persona que gestiona el ponche. */
export async function pedirAjuste(q: Quien, i: unknown, p: Peticion) {
  const e = await exigirEmpleado(q.uid);
  const a = validar(ajusteSchema, i);
  const r = await uno<{ futuro: boolean; pendientes: number; marca: boolean }>(`SELECT (:h::timestamp AT TIME ZONE 'America/Santo_Domingo') > now() AS futuro,
      (SELECT count(*)::int FROM nomina.ajustes_marca WHERE empleado_id = :e AND estado = 'pendiente') AS pendientes,
      (:m::bigint IS NULL OR EXISTS (SELECT 1 FROM nomina.marcas WHERE id = :m AND empleado_id = :e)) AS marca`, { h: a.hora, e: e.id, m: a.marca_id });
  if (r?.futuro) throw new HttpError(400, 'No se puede corregir una hora que todavía no llega.', 'hora');
  if (!r?.marca) throw new HttpError(404, 'Esa marca no es tuya.', 'marca_id');
  if ((r?.pendientes ?? 0) >= 10) throw new HttpError(409, 'Tienes 10 correcciones esperando: espera a que RR. HH. las revise.', 'pendientes');
  await ej(`INSERT INTO nomina.ajustes_marca (empleado_id, marca_id, tipo, hora, motivo, pedido_por)
    VALUES (:e, :m, :t, :h::timestamp AT TIME ZONE 'America/Santo_Domingo', :mo, :u)`, { e: e.id, m: a.marca_id, t: a.tipo, h: a.hora, mo: a.motivo, u: q.uid });
  await registrarLog(q.uid, 'pedir_correccion', 'ponche', `${e.nombre} pidió corregir ${NOMBRE_MARCA[a.tipo].toLowerCase()} del ${a.hora.replace('T', ' ')}`, p, { referencia: e.id });
  return { mensaje: 'Corrección enviada a RR. HH.' };
}
