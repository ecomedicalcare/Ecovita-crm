import { logoDeGrupo } from '../../marco/identidad';
import type { ConfigReserva, DiaSemanaReserva, HorarioReserva, HorasReserva, SemanaReserva } from '@ecovita/shared';
import { env } from '@/lib/env';
import { permitir } from '@/lib/limites';
import { HttpError } from '@/lib/http';
import { sel } from '@/lib/pg';
import { cfgNum, cfgTexto } from '../../acceso/config';
import { claveSitio, mensajeCaptcha, revisarCaptcha, tipoCaptcha } from '../../acceso/captcha';
import { hostDe } from '../../acceso/peticion';
import { disponibilidad } from '../disponibilidad';
import { paraReserva } from '../../recepcion/ajustes';
import { normalizarFecha, revisarDia, serviciosWeb } from './reserva';

/**
 * Lo que rodea a la reserva pública (lim-3): dominios permitidos, CORS, límite por IP, verificación humana, la
 * configuración que pide /reservar y las horas libres de un día. Nada de aquí muestra datos de pacientes ni de citas.
 */
export const origenes = () =>
  env()
    .WEB_RESERVA_ORIGENES.split(',')
    .map((x) => x.trim().replace(/\/$/, ''))
    .filter(Boolean);

/** CORS solo para los dominios de la página web de la clínica (la página /reservar de Ecognia es del mismo sitio). */
export function cors(req: Request): Record<string, string> {
  const o = req.headers.get('origin') ?? '';
  return origenes().includes(o)
    ? {
        'Access-Control-Allow-Origin': o,
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Accept',
        Vary: 'Origin',
      }
    : {};
}

/** Un navegador siempre manda Origin en un POST entre sitios: si viene, tiene que ser la web de la clínica o Ecognia. */
export function revisarOrigen(req: Request) {
  const o = req.headers.get('origin');
  if (!o) return;
  const propio = [env().APP_URL, `https://${hostDe(req)}`, `http://${hostDe(req)}`].map((x) => x.replace(/\/$/, ''));
  if (!origenes().includes(o) && !propio.includes(o)) throw new HttpError(403, 'Origen no permitido.', 'origen');
}

/** `max` peticiones por IP en `seg` segundos, compartido por todos los procesos (seguridad.limites, H-10). */
export async function frenar(clave: string, ip: string, max: number, seg: number) {
  if (!(await permitir(`${clave}:${ip}`, max, seg)))
    throw new HttpError(429, 'Demasiados intentos. Espere unos minutos y vuelva a intentarlo.', 'limite');
}

/**
 * Verificación humana con las claves del login (Turnstile o reCAPTCHA). La marca puede venir de /reservar o del formulario
 * de la página web (campo `captcha`, `cf-turnstile-response` o `g-recaptcha-response`). Sin claves, en producción no se
 * aceptan reservas: el formulario público nunca queda abierto a robots.
 */
/** ui-marco-1 (R2): en producción, sin claves del captcha no se aceptan reservas (la página lo avisa desde el paso 1). */
export const reservaDisponible = () => !!tipoCaptcha() || process.env.NODE_ENV !== 'production';

export async function verificarHumano(i: Record<string, unknown>, req: Request, ip: string) {
  if (!tipoCaptcha()) {
    if (!reservaDisponible())
      throw new HttpError(
        503,
        'Las reservas en línea no están configuradas todavía. Llame a la clínica para agendar.',
        'sin_config',
      );
    return;
  }
  const token = String(i.captcha ?? i['cf-turnstile-response'] ?? i['g-recaptcha-response'] ?? '');
  const hosts = [hostDe(req), env().APP_URL, ...origenes()].map((x) =>
    x.replace(/^https?:\/\//, '').replace(/\/.*$/, ''),
  );
  const motivo = await revisarCaptcha(token, 'reserva', ip, hosts);
  if (motivo) throw new HttpError(400, mensajeCaptcha(motivo), 'captcha');
}

export async function configReserva(): Promise<ConfigReserva> {
  const t = (k: string, d = '') => cfgTexto(k, d).then((v) => v.trim());
  return {
    servicios: await serviciosWeb(),
    captcha: { tipo: tipoCaptcha(), sitekey: claveSitio() },
    // E2E_RESERVA_PASOS (solo pruebas e2e): muestra los pasos aunque falten las claves; enviar sigue bloqueado (503)
    disponible: reservaDisponible() || process.env.E2E_RESERVA_PASOS === '1',
    dias: { min: await cfgNum('min_booking_days', 0, 0, 365), max: await cfgNum('max_booking_days', 60, 1, 730) },
    clinica: {
      nombre: (await t('clinic_nombre_com')) || (await t('clinic_name')),
      // logo-3 (L2 = A): el ícono cuadrado o el principal; solo rutas de Ecognia (lim-1b) y solo con el grupo encendido
      logo: (await logoDeGrupo('reserva', 'clinic_icono_path')) || (await logoDeGrupo('reserva')),
      logoOscuro: (await logoDeGrupo('reserva', 'clinic_icono_path'))
        ? ''
        : await logoDeGrupo('reserva', 'clinic_logo_white_path'),
      telefono: await t('clinic_phone'),
      whatsapp: await t('clinic_whatsapp'),
      direccion: await t('clinic_address'),
    },
    // res-5 (V3): solo los días activos y sus horas; nada de citas ni de médicos
    horario:
      await sel<HorarioReserva>(`SELECT (dia_semana % 7)::int AS dia, to_char(hora_inicio, 'HH24:MI') AS abre, to_char(hora_fin, 'HH24:MI') AS cierra
      FROM sistema.horarios_atencion WHERE activo AND deleted_at IS NULL AND hora_inicio IS NOT NULL AND hora_fin IS NOT NULL ORDER BY dia_semana, id`),
    // res-6 (R3): las ARS para «¿Usará seguro médico?»; solo id y nombre
    ars: await sel<{ id: number; nombre: string }>(
      `SELECT id::int, nombre FROM finanzas.ars WHERE activa AND deleted_at IS NULL ORDER BY nombre LIMIT 200`,
    ),
    // eco-8: «Que me llamen» necesita la verificación humana, igual que la reserva
    recepcion: await paraReserva(reservaDisponible() || process.env.E2E_RESERVA_PASOS === '1'),
    extra_estudio: await cfgNum('minutos_extra_por_estudio_adicional', 10, 0, 240),
  };
}

/** Horas de un día para el servicio elegido: solo la hora y si está libre (sin nombres, sin médicos). */
export async function horasReserva(f: string, item: number, extras: number[] = []): Promise<HorasReserva> {
  const fecha = normalizarFecha(f);
  if (!fecha) throw new HttpError(422, 'Fecha inválida.', 'fecha');
  const motivos = await revisarDia(fecha);
  if (motivos.length) return { fecha, horas: [], mensaje: motivos[0]! };
  const d = await disponibilidad(fecha, await duracionDe(item, extras), null, null);
  return {
    fecha,
    horas: d.slots.map((s) => ({ hora: s.hora, libre: s.disponible })),
    mensaje: d.slots.some((s) => s.disponible) ? '' : d.mensaje || 'No quedan horas libres ese día.',
  };
}

/** Minutos que ocupa el servicio elegido (o el intervalo de la agenda si no hay servicio). */
export async function duracionDe(item: number, extras: readonly number[] = []) {
  const base = await cfgNum('slot_interval_minutos', 30, 5, 240);
  const sv = await serviciosWeb(), dur = (id: number) => sv.find((s) => s.id === id)?.duracion || base;
  const ids = [item, ...extras.filter((x) => x && x !== item)].filter(Boolean);
  if (ids.length < 2) return (item && sv.find((s) => s.id === item)?.duracion) || base;
  // Tanda L: varios estudios en la misma cita, con la misma regla que la Agenda (el más largo + los minutos extra de cada otro)
  return Math.max(...ids.map(dur)) + (await cfgNum('minutos_extra_por_estudio_adicional', 10, 0, 240)) * (ids.length - 1);
}
/** «1,2» de la dirección → hasta 2 ids. */
export const extrasDe = (v: string | null) => (v ?? '').split(',').map(Number).filter((x) => Number.isInteger(x) && x > 0).slice(0, 2);

/**
 * res-2: los 7 días desde `desde`, con cuántas horas libres tiene cada uno y la primera, para la semana de la reserva.
 * Solo números y horas: nunca de quién son las citas.
 */
export async function semanaReserva(desde: string, item: number, extras: number[] = []): Promise<SemanaReserva> {
  const f0 = normalizarFecha(desde);
  if (!f0) throw new HttpError(422, 'Fecha inválida.', 'fecha');
  const dur = await duracionDe(item, extras);
  // Los 7 días a la vez (no uno tras otro): cada uno revisa si se puede reservar y cuenta sus horas libres.
  const dias = await Promise.all(
    Array.from({ length: 7 }, async (_, i): Promise<DiaSemanaReserva> => {
      const d = new Date(`${f0}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() + i);
      const fecha = d.toISOString().slice(0, 10);
      const motivos = await revisarDia(fecha);
      if (motivos.length) return { fecha, libres: 0, primera: null, mensaje: motivos[0]! };
      const libres = (await disponibilidad(fecha, dur, null, null)).slots.filter((x) => x.disponible);
      return {
        fecha,
        libres: libres.length,
        primera: libres[0]?.hora ?? null,
        mensaje: libres.length ? '' : 'Sin turnos libres.',
      };
    }),
  );
  return { desde: f0, dias };
}
