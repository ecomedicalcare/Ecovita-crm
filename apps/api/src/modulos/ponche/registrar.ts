import { despacharLuego } from '../avisos/eventos';
import { avisarMarca } from '../avisos/eventos-ponche';
import { MINUTOS_REPETIDA, NOMBRE_MARCA, permitidas, ultimaVigente, type TipoMarca } from '@ecovita/shared';
import { guardarArchivo } from '@/lib/archivos';
import { HttpError } from '@/lib/http';
import { ej, tx, uno } from '@/lib/pg';
import { asignaciones, jornadaEn, ZONA } from './comun';

/**
 * Guarda una marca (pon-2a y pon-2b, D8): la misma regla para el teléfono y el kiosco. Bloquea a la persona para que dos
 * toques seguidos no dejen dos marcas, descarta la repetida en 2 minutos y exige el orden de la jornada.
 */
export interface NuevaMarca {
  empleado_id: number; tipo: TipoMarca; hora: number; hora_equipo: string | null; origen: 'movil' | 'kiosco';
  dispositivo_id: number | null; sucursal_id: number; lat: number | null; lng: number | null; distancia_m: number | null;
  precision_m: number | null; foto: string | null; fuera_linea: boolean; ip: string | null;
  /** null: la tablet con su enlace propio (pon-5), que no tiene usuario. */
  usuario_id: number | null;
}

/** La última marca de la persona en las 26 horas anteriores a `hora` (ms). */
export const ultimaMarca = (empleado: number, hora: number, c?: unknown) =>
  uno<{ tipo: TipoMarca; hace: number }>(`SELECT tipo, extract(epoch FROM (to_timestamp(:h / 1000.0) - hora))::float8 AS hace FROM nomina.marcas
    WHERE empleado_id = :e AND hora <= to_timestamp(:h / 1000.0) AND hora > to_timestamp(:h / 1000.0) - interval '26 hours' ORDER BY hora DESC LIMIT 1`,
  { e: empleado, h: hora }, c as never);

/** BTN-001: la última marca, solo si su jornada sigue abierta (su turno más 4 h); si no, null y toca la entrada. */
export async function ultimaAbierta(empleado: number, hora: number, c?: unknown): Promise<TipoMarca | null> {
  const ult = await ultimaMarca(empleado, hora, c);
  if (!ult || ult.tipo === 'salida') return ult?.tipo ?? null;
  const fecha = new Date(hora - ult.hace * 1000).toLocaleDateString('en-CA', { timeZone: ZONA });
  return ultimaVigente({ ultima: ult.tipo, haceMin: ult.hace / 60, jornada: jornadaEn((await asignaciones(fecha, empleado))[0], fecha) });
}

export async function registrarMarca(m: NuevaMarca): Promise<{ mensaje: string; repetida: boolean }> {
  const r = await tx(async (c) => {
    await uno(`SELECT id FROM nomina.empleados WHERE id = :e FOR UPDATE`, { e: m.empleado_id }, c);
    const ult = await ultimaMarca(m.empleado_id, m.hora, c);
    if (ult && ult.tipo === m.tipo && ult.hace < MINUTOS_REPETIDA * 60) return { mensaje: `${NOMBRE_MARCA[m.tipo]} ya estaba marcada.`, repetida: true };
    const toca = permitidas(await ultimaAbierta(m.empleado_id, m.hora, c));
    if (!toca.includes(m.tipo)) throw new HttpError(409, `Ahora toca marcar: ${toca.map((t) => NOMBRE_MARCA[t]).join(' o ')}.`, 'tipo');
    const foto = m.foto ? (await guardarArchivo('ponche/fotos', Buffer.from(m.foto, 'base64'), { maxBytes: 600_000, aceptar: ['jpg', 'webp', 'png'] })).ruta : null;
    await ej(`INSERT INTO nomina.marcas (empleado_id, tipo, hora, hora_equipo, origen, dispositivo_id, sucursal_id, lat, lng, distancia_m, precision_m, foto, fuera_linea, ip, usuario_id)
      VALUES (:e, :t, to_timestamp(:h / 1000.0), :he::timestamptz, :o, :d, :s, :la, :lo, :di, :pr, :f, :fl, :ip, :u)`,
    { e: m.empleado_id, t: m.tipo, h: m.hora, he: m.hora_equipo, o: m.origen, d: m.dispositivo_id, s: m.sucursal_id, la: m.lat, lo: m.lng,
      di: m.distancia_m, pr: m.precision_m, f: foto, fl: m.fuera_linea, ip: m.ip, u: m.usuario_id }, c);
    await avisarMarca(c, m.empleado_id, m.tipo, m.hora, m.origen); // av-5: asistencia en vivo
    return { mensaje: `${NOMBRE_MARCA[m.tipo]} marcada${m.fuera_linea ? ' (sin internet, queda para revisión)' : ''}.`, repetida: false };
  });
  if (!r.repetida) despacharLuego();
  return r;
}
