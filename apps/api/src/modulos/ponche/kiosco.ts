import { INTENTOS_PIN, MINUTOS_BLOQUEO_PIN, NOMBRE_MARCA, kioscoEstadoSchema, kioscoMarcarSchema, permitidas, ponerPinSchema,
  type KioscoDatos, type KioscoEstado } from '@ecovita/shared';
import { hashPassword, verificarPassword } from '@/lib/auth/password';
import { HttpError } from '@/lib/http';
import { ej, sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { exigir, idDe, validar, type Quien } from '../nomina/comun';
import { exigirEmpleado, exigirPonche } from './comun';
import { registrarMarca, ultimaAbierta } from './registrar';

/**
 * Kiosco de ponche (pon-2b, D5): la tableta de recepción marca por cada persona con su PIN y una foto obligatoria. Solo
 * la usa quien tiene «Kiosco de ponche» (Carlos, 16-dic-2026), que no da acceso a la nómina. El PIN se guarda con bcrypt
 * y cinco errados seguidos bloquean a esa persona 15 minutos; cada error queda en la bitácora. La tablet con su enlace
 * propio (pon-5, tabletas.ts) usa estas mismas funciones sin usuario (`uid` 0).
 */
const exigirKiosco = (q: Quien) => exigir(q, 'puede_usar_kiosco_ponche', 'Esta sesión no es un kiosco de ponche.');

export async function datosKiosco(q: Quien): Promise<KioscoDatos> {
  exigirKiosco(q);
  return leerKiosco();
}
export async function leerKiosco(): Promise<KioscoDatos> {
  const [personas, sedes] = await Promise.all([
    sel<{ id: number; nombre: string }>(`SELECT id::int, nombres || ' ' || apellidos AS nombre FROM nomina.empleados
      WHERE deleted_at IS NULL AND estado = 'activo' AND tipo <> 'honorarios' AND pin_hash IS NOT NULL ORDER BY nombres, apellidos`),
    sel<{ id: number; nombre: string }>(`SELECT id::int, nombre FROM finanzas.sucursales WHERE deleted_at IS NULL AND activo ORDER BY nombre`),
  ]);
  return { personas, sedes };
}

/**
 * El intento se descuenta ANTES de comparar el PIN y en una sola sentencia: así, muchas peticiones a la vez no cuentan
 * como un solo error (pon-5: el enlace de la tableta no pide sesión). El quinto deja el bloqueo puesto; acertar lo quita.
 */
async function verificarPin(uid: number, empleado: number, pin: string, p: Peticion): Promise<string> {
  const e = await uno<{ nombre: string; pin_hash: string | null }>(`SELECT nombres || ' ' || apellidos AS nombre, pin_hash
    FROM nomina.empleados WHERE id = :e AND deleted_at IS NULL AND estado = 'activo'`, { e: empleado });
  if (!e?.pin_hash) throw new HttpError(409, 'Esa persona todavía no tiene PIN: lo pone en «Ponchar» desde su teléfono.', 'pin');
  const i = await uno<{ n: number }>(`UPDATE nomina.empleados SET pin_intentos = CASE WHEN pin_intentos + 1 >= :max THEN 0 ELSE pin_intentos + 1 END,
      pin_bloqueado_hasta = CASE WHEN pin_intentos + 1 >= :max THEN now() + make_interval(mins => :m) END
    WHERE id = :e AND (pin_bloqueado_hasta IS NULL OR pin_bloqueado_hasta <= now()) RETURNING pin_intentos::int AS n`,
  { e: empleado, max: INTENTOS_PIN, m: MINUTOS_BLOQUEO_PIN });
  if (!i) {
    const b = await uno<{ min: number }>(`SELECT greatest(1, ceil(extract(epoch FROM (pin_bloqueado_hasta - now())) / 60))::int AS min FROM nomina.empleados WHERE id = :e`, { e: empleado });
    throw new HttpError(429, `Demasiados PIN errados: espera ${b?.min ?? MINUTOS_BLOQUEO_PIN} min o pídele a RR. HH. que lo revise.`, 'pin');
  }
  if (await verificarPassword(pin, e.pin_hash)) {
    await ej(`UPDATE nomina.empleados SET pin_intentos = 0, pin_bloqueado_hasta = NULL WHERE id = :e`, { e: empleado });
    return e.nombre;
  }
  const bloquea = i.n === 0, quedan = INTENTOS_PIN - i.n;
  await registrarLog(uid, 'pin_errado', 'ponche', `PIN errado en el kiosco para ${e.nombre}${bloquea ? ' (bloqueado 15 min)' : ''}`, p, { referencia: empleado });
  throw new HttpError(403, bloquea ? `PIN errado. Se bloqueó ${MINUTOS_BLOQUEO_PIN} minutos.` : `PIN errado. ${quedan === 1 ? 'Te queda 1 intento' : `Te quedan ${quedan} intentos`}.`, 'pin');
}

/** Con el PIN correcto, a quién saluda y qué le toca marcar. */
export async function estadoKiosco(q: Quien, i: unknown, p: Peticion): Promise<KioscoEstado> {
  exigirKiosco(q);
  return verEstado(q.uid, i, p);
}
export async function verEstado(uid: number, i: unknown, p: Peticion): Promise<KioscoEstado> {
  const k = validar(kioscoEstadoSchema, i);
  const nombre = await verificarPin(uid, k.empleado_id, k.pin, p);
  return { nombre, permitidas: permitidas(await ultimaAbierta(k.empleado_id, Date.now())) };
}

export async function marcarKiosco(q: Quien, i: unknown, p: Peticion) {
  exigirKiosco(q);
  return guardarMarca(q.uid, i, p);
}
export async function guardarMarca(uid: number, i: unknown, p: Peticion) {
  const k = validar(kioscoMarcarSchema, i);
  const nombre = await verificarPin(uid, k.empleado_id, k.pin, p);
  if (!(await uno(`SELECT 1 FROM finanzas.sucursales WHERE id = :s AND deleted_at IS NULL AND activo`, { s: k.sucursal_id })))
    throw new HttpError(404, 'La sede de este kiosco no existe: elígela otra vez.', 'sucursal_id');
  const r = await registrarMarca({ empleado_id: k.empleado_id, tipo: k.tipo, hora: Date.now(), hora_equipo: null, origen: 'kiosco', dispositivo_id: null,
    sucursal_id: k.sucursal_id, lat: null, lng: null, distancia_m: null, precision_m: null, foto: k.foto, fuera_linea: false, ip: p.ip, usuario_id: uid || null });
  if (!r.repetida) await registrarLog(uid, 'marca_kiosco', 'ponche', `${nombre} marcó ${NOMBRE_MARCA[k.tipo].toLowerCase()} en el kiosco`, p, { referencia: k.empleado_id });
  return { ...r, mensaje: `${nombre}: ${r.mensaje.charAt(0).toLowerCase()}${r.mensaje.slice(1)}` };
}

/** La persona pone o cambia su PIN desde «Ponchar». */
export async function ponerPin(q: Quien, i: unknown, p: Peticion) {
  const e = await exigirEmpleado(q.uid);
  const r = validar(ponerPinSchema, i);
  await ej(`UPDATE nomina.empleados SET pin_hash = :h, pin_puesto_en = now(), pin_intentos = 0, pin_bloqueado_hasta = NULL WHERE id = :e`,
    { h: await hashPassword(r.pin), e: e.id });
  await registrarLog(q.uid, 'poner_pin', 'ponche', `${e.nombre} puso su PIN del kiosco`, p, { referencia: e.id });
  return { mensaje: 'PIN guardado: ya puedes marcar en el kiosco.' };
}

/** RR. HH. borra el PIN (olvidado o bloqueado); la persona pone uno nuevo desde «Ponchar». */
export async function borrarPin(q: Quien, i: unknown, p: Peticion) {
  exigirPonche(q);
  const id = idDe((i as { id?: unknown })?.id);
  const e = await uno<{ nombre: string }>(`SELECT nombres || ' ' || apellidos AS nombre FROM nomina.empleados WHERE id = :id AND deleted_at IS NULL`, { id });
  if (!e) throw new HttpError(404, 'Ese empleado no existe.', 'id');
  await ej(`UPDATE nomina.empleados SET pin_hash = NULL, pin_puesto_en = NULL, pin_intentos = 0, pin_bloqueado_hasta = NULL WHERE id = :id`, { id });
  await registrarLog(q.uid, 'borrar_pin', 'ponche', `Borró el PIN del kiosco de ${e.nombre}`, p, { referencia: id });
  return { mensaje: 'PIN borrado: la persona pone uno nuevo desde «Ponchar».' };
}
