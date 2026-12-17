import { randomBytes } from 'node:crypto';
import {
  constanciaSchema, numeroLiq, totalesConstancia, type ConstanciaRetencion, type DatosConstancias, type FilaConstancia, type MedicoConstancia,
} from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, uno, type Cliente } from '@/lib/pg';
import { enviarCorreo, urlApp } from '../acceso/correo';
import type { Peticion } from '../acceso/registro';
import { hoyRD, validar, type Quien } from '../nomina/comun';
import { registrarLog } from '../perfil/registro';
import { CORREO_VALIDO, DIAS_ENLACE, M, exigirGestionar, huellaEnlace } from './comun';
import { clinicaDoc, gestiona } from './liq-leer';

/**
 * Constancia anual de retención (hon-4a2, P6 aprobada por Carlos el 17-dic-2026): por médico y año, con lo pagado en el
 * año (cada liquidación cuenta en el año de su primer pago, como en el IR-17). La emite quien gestiona los honorarios;
 * imprimirla o mandarla queda en la bitácora, y el envío usa el enlace privado de un solo uso de hon-3b2.
 */
const PAGADAS = (medicos = '') => `FROM nomina.honorario_liquidaciones l ${medicos}
  JOIN LATERAL (SELECT min(fecha) AS primero FROM compras.pagos WHERE factura_id = l.compra_id AND NOT anulado) p ON true
  WHERE l.deleted_at IS NULL AND l.estado <> 'anulada' AND p.primero >= make_date(:anio, 1, 1) AND p.primero < make_date(:anio + 1, 1, 1)`;
const QUIEN = `(SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = :uid)`;

/** Los médicos con liquidaciones pagadas en el año, con su retención y si ya se les mandó la constancia. */
export async function verConstancias(q: Quien, s: URLSearchParams): Promise<DatosConstancias> {
  const a = Number(s.get('anio')), anio = Number.isInteger(a) && a >= 2020 && a <= 2100 ? a : Number(hoyRD().slice(0, 4)) - 1;
  const medicos = await sel<MedicoConstancia>(`SELECT l.medico_id::int, trim(m.nombre || ' ' || coalesce(m.apellido, '')) AS medico, count(*)::int AS liquidaciones,
      sum(l.retencion)::float8 AS retencion, nullif(trim(m.email), '') IS NOT NULL AS correo,
      (SELECT max(e.creado_en)::date::text FROM nomina.honorario_enlaces e WHERE e.doc = 'constancia' AND e.medico_id = l.medico_id AND e.anio = :anio) AS enviada
    ${PAGADAS('JOIN clinico.medicos m ON m.id = l.medico_id')}
    GROUP BY l.medico_id, m.nombre, m.apellido, m.email ORDER BY 2`, { anio });
  return { anio, medicos, gestiona: gestiona(q) };
}

/** Lo que lleva la constancia. `uid` es quien la emite (firma). */
export async function datosConstancia(medico_id: number, anio: number, uid: number, c?: Cliente): Promise<ConstanciaRetencion> {
  const filas = await sel<Omit<FilaConstancia, 'numero'> & { id: number; persona: 'fisica' | 'sociedad'; rnc: string | null }>(`SELECT l.id::int, to_char(l.mes, 'YYYY-MM') AS mes,
      p.primero::text AS fecha_pago, l.ncf, l.bruto::float8 AS bruto, l.retencion::float8 AS retencion, l.neto::float8 AS neto, l.persona, l.rnc
    ${PAGADAS()} AND l.medico_id = :m ORDER BY p.primero, l.id`, { anio, m: medico_id }, c);
  const m = await uno<{ medico: string; cedula: string | null; emite: string | null }>(`SELECT trim(nombre || ' ' || coalesce(apellido, '')) AS medico,
      nullif(trim(cedula), '') AS cedula, ${QUIEN} AS emite FROM clinico.medicos WHERE id = :m`, { m: medico_id, uid }, c);
  if (!m) throw new HttpError(404, 'No se encontró el médico.', 'medico');
  const ult = filas[filas.length - 1];
  return {
    medico_id, medico: m.medico, persona: ult?.persona ?? 'fisica', rnc: ult?.rnc ?? null, cedula: m.cedula, anio,
    filas: filas.map(({ id, persona: _p, rnc: _r, ...f }) => ({ ...f, numero: numeroLiq(id) })), totales: totalesConstancia(filas),
    clinica: await clinicaDoc(), emite: m.emite ?? 'Administración', emitida: hoyRD(),
  };
}

export async function imprimirConstancia(q: Quien, s: URLSearchParams, p: Peticion): Promise<ConstanciaRetencion> {
  exigirGestionar(q);
  const x = validar(constanciaSchema, { medico_id: Number(s.get('medico')), anio: Number(s.get('anio')) });
  const d = await datosConstancia(x.medico_id, x.anio, q.uid);
  if (!d.filas.length) throw new HttpError(409, `${d.medico} no tiene liquidaciones pagadas en ${x.anio}.`, 'vacio');
  await registrarLog(q.uid, 'exportar_constancia_honorarios', M, `Constancia de retención ${x.anio} de ${d.medico}`, p, { referencia: x.medico_id, estricto: true });
  return d;
}

/** P6: la manda al médico por el enlace privado de un solo uso (vence en 7 días). */
export async function enviarConstancia(q: Quien, i: unknown, p: Peticion) {
  exigirGestionar(q);
  const x = validar(constanciaSchema, i);
  const d = await datosConstancia(x.medico_id, x.anio, q.uid);
  if (!d.filas.length) throw new HttpError(409, `${d.medico} no tiene liquidaciones pagadas en ${x.anio}.`, 'vacio');
  const m = await uno<{ correo: string | null }>(`SELECT nullif(trim(email), '') AS correo FROM clinico.medicos WHERE id = :id`, { id: x.medico_id });
  const correo = m?.correo ?? '';
  if (!CORREO_VALIDO.test(correo)) throw new HttpError(409, `${d.medico} no tiene un correo válido: agréguelo en su ficha de médico.`, 'correo');
  const token = randomBytes(32).toString('base64url'), h = huellaEnlace(token);
  await ej(`INSERT INTO nomina.honorario_enlaces (doc, medico_id, anio, huella, correo, vence_en, creado_por)
    VALUES ('constancia', :m, :a, :h, :c, now() + make_interval(days => :d), :u)`, { m: x.medico_id, a: x.anio, h, c: correo, d: DIAS_ENLACE, u: q.uid });
  const ok = await enviarCorreo(correo, d.medico, `Constancia de retención de ISR · ${x.anio}`, 'Su constancia de retención',
    [`Ya está disponible la constancia de lo que se le retuvo de impuesto sobre la renta en ${x.anio}, para su declaración jurada.`,
      `El enlace es personal, sirve una sola vez y vence en ${DIAS_ENLACE} días. Al abrirlo puede imprimirla o guardarla en PDF.`],
    { texto: 'Ver mi constancia', url: urlApp(`/honorario?t=${token}`) },
    'Si usted no esperaba este correo, no abra el enlace y avísele a la administración de la clínica.');
  await registrarLog(q.uid, 'enviar_honorarios', M, `${ok ? 'Envió' : 'No pudo enviar'} la constancia de retención ${x.anio} a ${d.medico}`, p, { referencia: x.medico_id });
  // Sin correo enviado, el enlace no sirve a nadie: se borra
  if (!ok) await ej(`DELETE FROM nomina.honorario_enlaces WHERE huella = :h`, { h });
  if (!ok) throw new HttpError(502, 'No se pudo enviar el correo: revise el correo de salida en Configuraciones.', 'correo');
  return { mensaje: `Enviada a ${correo}. El enlace vence en ${DIAS_ENLACE} días.` };
}
