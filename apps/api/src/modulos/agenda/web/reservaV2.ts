import { ej, uno, type Cliente } from '@/lib/pg';
import {
  LEGAL_VERSION,
  ReservaV2Schema,
  ReservaWebSchema,
  documentoGuardado,
  erroresCruzadosCrudos,
  esReservaV2,
  type ReservaV2,
  type ReservaWeb,
} from '@ecovita/shared';
import { HttpError } from '@/lib/http';

/**
 * res-6 (docs/propuesta-reserva-v2.md, Carlos 14-dic-2026): la página /reservar manda `v: 2` con los datos nuevos
 * (para quién, nombres y apellidos, nacimiento, sexo, documento con tipo, WhatsApp, seguro y consentimientos). El
 * formulario de la página web de la clínica sigue igual (`ReservaWebSchema`). Las dos terminan en la misma cita.
 */
export interface LeidaReserva {
  r: ReservaWeb;
  v2: ReservaV2 | null;
}

const err = (m: string) => new HttpError(422, m, 'reserva');
const lista = (issues: { message: string }[]) =>
  `Errores en el formulario:\n- ${[...new Set(issues.map((x) => x.message))].join('\n- ')}`;

/** Lee y valida lo enviado con el esquema que corresponde; la v2 se lleva a la forma común de la cita. */
export function leerReserva(i: Record<string, unknown>): LeidaReserva {
  if (!esReservaV2(i)) {
    const p = ReservaWebSchema.safeParse(i);
    if (!p.success) throw err(lista(p.error.issues));
    return { r: p.data, v2: null };
  }
  const p = ReservaV2Schema.safeParse(i);
  // Zod salta las reglas cruzadas mientras otro campo falle: se suman para avisar de todo a la vez (como el navegador)
  if (!p.success)
    throw err(lista([...p.error.issues, ...erroresCruzadosCrudos(i).map(([, message]) => ({ message }))]));
  const v = p.data;
  const r: ReservaWeb = {
    nombre: `${v.nombres} ${v.apellidos}`.slice(0, 120),
    documento: v.documento ? documentoGuardado(v) : '',
    email: v.email,
    telefono: v.telefono,
    fecha: v.fecha,
    hora: v.hora,
    item_id: v.item_id,
    estudio: v.estudio,
    mensaje: v.mensaje,
  };
  return { r, v2: v };
}

/** Lo nuevo de la v2 en la cita recién creada y la evidencia de los consentimientos (fecha, IP, navegador y versión). */
export async function guardarV2(c: Cliente, id: number, v: ReservaV2, ip: string, ua: string) {
  // Una ARS que no existe o está apagada no se guarda (la clínica la confirma en recepción).
  const ars =
    v.seguro && v.ars_id
      ? ((
          await uno<{ id: number }>(
            `SELECT id::int FROM finanzas.ars WHERE id = :a AND activa AND deleted_at IS NULL`,
            { a: v.ars_id },
            c,
          )
        )?.id ?? null)
      : null;
  await ej(
    `UPDATE agenda.citas SET paciente_nombre = :n, paciente_apellido = :a, fecha_nacimiento = :fn::date, sexo = :s,
      documento_tipo = :dt, telefono_whatsapp = :w, reserva_para = :para, reserva_por_nombre = :pn, reserva_parentesco = :pp,
      ars_id = :ars, ars_afiliado = :af, idioma = :idi WHERE id = :id`,
    {
      id,
      n: v.nombres,
      a: v.apellidos,
      fn: v.nacimiento,
      s: v.sexo,
      dt: v.documento ? v.documento_tipo : null,
      w: v.whatsapp,
      para: v.para,
      pn: v.para === 'otro' ? v.por_nombre : null,
      pp: v.para === 'otro' ? v.parentesco : null,
      ars,
      af: ars && v.ars_afiliado ? v.ars_afiliado : null,
      idi: v.idioma === 'en' ? 'en' : 'es',
    },
    c,
  );
  for (const [tipo, aceptado] of [
    ['privacidad', v.acepta_privacidad],
    ['recordatorios_whatsapp', v.recordatorios],
  ] as const)
    await ej(
      `INSERT INTO agenda.cita_consentimientos (cita_id, tipo, aceptado, version, ip, navegador) VALUES (:id, :t, :ok, :ver, :ip, :ua)
        ON CONFLICT (cita_id, tipo) DO NOTHING`,
      { id, t: tipo, ok: aceptado, ver: LEGAL_VERSION, ip, ua: ua.slice(0, 300) },
      c,
    );
}

/** Ronda 5 · Lo mismo para la cita reservada en el chat: ARS, WhatsApp, idioma y los consentimientos que aceptó al confirmar. */
export async function guardarChat(c: Cliente, id: number, x: { ars: number; whatsapp: boolean; idioma: 'es' | 'en'; recordatorios: boolean }, ip: string, ua: string) {
  await ej(`UPDATE agenda.citas SET telefono_whatsapp = :w, idioma = :idi,
      ars_id = (SELECT id FROM finanzas.ars WHERE id = :ars AND activa AND deleted_at IS NULL) WHERE id = :id`, { id, w: x.whatsapp, idi: x.idioma, ars: x.ars || null }, c);
  for (const [t, ok] of [['privacidad', true], ['recordatorios_whatsapp', x.recordatorios]] as const)
    await ej(`INSERT INTO agenda.cita_consentimientos (cita_id, tipo, aceptado, version, ip, navegador) VALUES (:id, :t, :ok, :ver, :ip, :ua)
      ON CONFLICT (cita_id, tipo) DO NOTHING`, { id, t, ok, ver: LEGAL_VERSION, ip, ua: ua.slice(0, 300) }, c);
}
