import { createHash, randomBytes } from 'node:crypto';
import { nombrePeriodo, type FormaPago, type TipoPeriodo, type VolanteDatos } from '@ecovita/shared';
import { z } from 'zod';
import { HttpError } from '@/lib/http';
import { ej, sel, tx, uno, type Cliente } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';
import { enviarCorreo, urlApp } from '../acceso/correo';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { exigir, exigirDetalle, validar, type Quien } from './comun';

/**
 * Volante de pago (nom-4, D2–D3): media carta para imprimir desde Nómina y, por correo, un enlace firmado de un solo
 * uso que vence en 7 días. Solo se guarda la huella (sha256) del enlace; abrirlo lo gasta y queda en la bitácora.
 */
const DIAS_ENLACE = 7;
const huella = (t: string) => createHash('sha256').update(t).digest('hex');
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Linea = VolanteDatos['lineas'][number];
type Cab = {
  quincena: string;
  tipo: TipoPeriodo;
  anio: number | null;
  etiqueta: string | null;
  estado: string;
  dias: number | null;
  salario: number;
  bruto: number;
  descuentos: number;
  neto: number;
  nombre: string;
  codigo: string;
  documento: string;
  cargo: string;
  forma: string | null;
  fecha: string | null;
  referencia: string | null;
};

/** Los datos del volante de un recibo de una quincena aprobada o pagada. */
export async function datosVolante(id: number, c?: Cliente): Promise<VolanteDatos> {
  const r = await uno<Cab>(
    `SELECT to_char(p.quincena, 'YYYY-MM-DD') AS quincena, p.tipo, p.anio, p.etiqueta, p.estado, r.dias::float, r.salario_mensual::float AS salario,
      r.bruto::float, r.descuentos::float, r.neto::float, e.nombres || ' ' || e.apellidos AS nombre, coalesce(e.codigo, '') AS codigo,
      e.documento, coalesce((SELECT k.nombre FROM nomina.cargos k WHERE k.id = e.cargo_id), '') AS cargo,
      r.forma_pago AS forma, r.pagado_en::text AS fecha, r.referencia
    FROM nomina.recibos r JOIN nomina.periodos p ON p.id = r.periodo_id JOIN nomina.empleados e ON e.id = r.empleado_id WHERE r.id = :id`,
    { id },
    c,
  );
  if (!r) throw new HttpError(404, 'Recibo no encontrado.', 'no_encontrado');
  if (r.estado === 'calculada') throw new HttpError(409, 'El volante sale cuando la quincena está aprobada.', 'estado');
  const lineas = await sel<Linea>(
    `SELECT nombre, tipo, monto::float, explica FROM nomina.recibo_lineas WHERE recibo_id = :id ORDER BY orden`,
    { id },
    c,
  );
  const [nombre = '', rnc = '', direccion = '', telefono = '', logo = ''] = await Promise.all(
    ['clinic_name', 'clinic_rnc', 'clinic_address', 'clinic_phone', 'clinic_logo_path'].map((k) => cfgTexto(k, '')),
  );
  return {
    clinica: { nombre: nombre || 'Clínica', rnc, direccion, telefono, logo: logo || null },
    empleado: { nombre: r.nombre, codigo: r.codigo, documento: r.documento, cargo: r.cargo },
    quincena: r.quincena,
    periodo: nombrePeriodo(r.tipo, r.quincena, r.anio, r.etiqueta),
    dias: r.dias,
    salarioMensual: r.salario,
    bruto: r.bruto,
    descuentos: r.descuentos,
    neto: r.neto,
    lineas,
    pago:
      r.forma && r.fecha
        ? { forma: r.forma as FormaPago, fecha: r.fecha, referencia: r.referencia ?? '', origen: '', pagadoPor: '' }
        : null,
  };
}

/** Volante para imprimir desde Nómina: lleva el salario, así que queda en la bitácora (o no sale, SEG-7). */
export async function verVolante(q: Quien, id: number, p: Peticion): Promise<VolanteDatos> {
  exigirDetalle(q, true);
  const d = await datosVolante(id);
  await registrarLog(
    q.uid,
    'exportar_volante',
    'nomina',
    `Volante de ${d.empleado.nombre}, ${d.periodo}`,
    p,
    { referencia: id, estricto: true },
  );
  return d;
}

const enviarSchema = z.object({
  periodo: z.coerce.number().int().positive(),
  ids: z.array(z.coerce.number().int().positive()).max(500).optional().default([]),
});

/** Envía por correo el enlace del volante a cada empleado con correo (los elegidos o toda la quincena). */
export async function enviarVolantes(q: Quien, i: unknown, p: Peticion) {
  exigir(q, 'puede_pagar_nomina', 'Solo quien paga la nómina puede enviar los volantes.');
  const d = validar(enviarSchema, i);
  const per = await uno<{ quincena: string; estado: string; tipo: TipoPeriodo; anio: number | null; etiqueta: string | null }>(
    `SELECT to_char(quincena, 'YYYY-MM-DD') AS quincena, estado, tipo, anio, etiqueta FROM nomina.periodos WHERE id = :id`,
    { id: d.periodo },
  );
  if (!per) throw new HttpError(404, 'Quincena no encontrada.', 'no_encontrado');
  if (per.estado === 'calculada')
    throw new HttpError(409, 'Los volantes se envían cuando la quincena está aprobada.', 'estado');
  const recs = await sel<{ id: number; nombre: string; correo: string | null }>(
    `SELECT r.id::int, e.nombres AS nombre, e.correo FROM nomina.recibos r
    JOIN nomina.empleados e ON e.id = r.empleado_id WHERE r.periodo_id = :per AND (cardinality(:ids::bigint[]) = 0 OR r.id = ANY(:ids::bigint[]))`,
    { per: d.periodo, ids: d.ids },
  );
  const quincena = nombrePeriodo(per.tipo, per.quincena, per.anio, per.etiqueta);
  let enviados = 0,
    sinCorreo = 0,
    fallidos = 0;
  for (const r of recs) {
    const correo = (r.correo ?? '').trim();
    if (!CORREO.test(correo)) {
      sinCorreo++;
      continue;
    }
    const token = randomBytes(32).toString('base64url');
    await ej(
      `INSERT INTO nomina.volante_enlaces (recibo_id, huella, correo, vence_en, creado_por)
      VALUES (:r, :h, :c, now() + make_interval(days => :d), :u)`,
      { r: r.id, h: huella(token), c: correo, d: DIAS_ENLACE, u: q.uid },
    );
    const ok = await enviarCorreo(
      correo,
      r.nombre,
      `Su volante de pago · ${quincena}`,
      'Su volante de pago',
      [
        `Ya está disponible su volante de pago de la ${quincena}.`,
        `El enlace es personal, sirve una sola vez y vence en ${DIAS_ENLACE} días. Al abrirlo puede imprimirlo o guardarlo en PDF.`,
      ],
      { texto: 'Ver mi volante', url: urlApp(`/volante?t=${token}`) },
      'Si usted no esperaba este correo, no abra el enlace y avísele a Recursos Humanos.',
    );
    if (ok) enviados++;
    else fallidos++;
  }
  await registrarLog(
    q.uid,
    'enviar_volantes',
    'nomina',
    `Envió ${enviados} volante(s) de la ${quincena} por correo (${sinCorreo} sin correo, ${fallidos} fallido(s))`,
    p,
    { referencia: d.periodo },
  );
  if (!enviados && fallidos)
    throw new HttpError(
      502,
      'No se pudo enviar ningún correo: revisa el correo de salida en Configuraciones.',
      'correo',
    );
  const extra = [sinCorreo && `${sinCorreo} sin correo registrado`, fallidos && `${fallidos} no se pudieron enviar`]
    .filter(Boolean)
    .join(' y ');
  return { mensaje: `${enviados} volante(s) enviado(s)${extra ? `; ${extra}.` : '.'}`, enviados, sinCorreo, fallidos };
}

/** Abre el volante con el enlace del correo: una sola vez y antes de que venza. */
export async function abrirVolante(token: string, p: Peticion): Promise<VolanteDatos> {
  if (!/^[A-Za-z0-9_-]{30,60}$/.test(token)) throw new HttpError(404, 'El enlace no es válido.', 'enlace');
  const r = await tx(async (c) => {
    const e = await uno<{ id: number; recibo: number; usado: boolean; vencido: boolean }>(
      `SELECT id::int, recibo_id::int AS recibo,
        usado_en IS NOT NULL AS usado, vence_en < now() AS vencido FROM nomina.volante_enlaces WHERE huella = :h FOR UPDATE`,
      { h: huella(token) },
      c,
    );
    if (!e) throw new HttpError(404, 'El enlace no es válido.', 'enlace');
    if (e.usado)
      throw new HttpError(410, 'Este enlace ya se usó. Pida a Recursos Humanos que le envíe uno nuevo.', 'usado');
    if (e.vencido)
      throw new HttpError(410, 'Este enlace venció. Pida a Recursos Humanos que le envíe uno nuevo.', 'vencido');
    await ej(`UPDATE nomina.volante_enlaces SET usado_en = now() WHERE id = :id`, { id: e.id }, c);
    return { e, d: await datosVolante(e.recibo, c) };
  });
  await registrarLog(
    0,
    'ver_volante_enlace',
    'nomina',
    `${r.d.empleado.nombre} abrió su volante de la ${r.d.periodo} con el enlace del correo`,
    p,
    { referencia: r.e.recibo },
  );
  return r.d;
}
