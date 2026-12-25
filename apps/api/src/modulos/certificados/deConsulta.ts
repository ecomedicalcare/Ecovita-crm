import { esDeConsulta, textoPendiente } from '@ecovita/shared';
import { err, fecha } from './comun';

/**
 * Licencia médica y constancia de asistencia (con-4): solo salen de una consulta, van incluidas en ella (sin factura de
 * certificado) y sus datos se exigen aquí. La fecha final se calcula: el primer día de reposo cuenta.
 */
type I = Record<string, unknown>;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const hora = (v: unknown) => (HORA.test(String(v ?? '')) ? String(v) : null);

/** Una licencia firmada no sale con «[REPOSO_DIAS]» u otro dato por llenar. */
export function sinPendientes(texto: string) {
  if (textoPendiente(texto)) throw err('Queda un dato entre corchetes sin completar en el texto.');
}

export interface CamposDeConsulta { dirigido: string | null; llegada: string | null; salida: string | null; reposo: number | null; fi: string | null; ff: string | null }

export function camposDeConsulta(tipo: string, i: I): CamposDeConsulta | null {
  if (!esDeConsulta(tipo)) return null;
  const dirigido = String(i.dirigido_a ?? '').replace(/<[^>]*>/g, '').trim().slice(0, 150) || null;
  if (!String(i.texto_personalizado ?? '').replace('[NO_PAC_TABLE]', '').trim()) throw err('Escribe el texto del documento.');
  sinPendientes(String(i.texto_personalizado));
  if (tipo === 'licencia') {
    const fi = fecha(i.fecha_inicio), dias = Number(i.reposo_dias);
    if (!fi) throw err('Indica desde qué día empieza el reposo.');
    if (!Number.isInteger(dias) || dias < 1 || dias > 365) throw err('Los días de reposo van de 1 a 365.');
    const f = new Date(`${fi}T12:00:00Z`);
    f.setUTCDate(f.getUTCDate() + dias - 1);
    return { dirigido, llegada: null, salida: null, reposo: dias, fi, ff: f.toISOString().slice(0, 10) };
  }
  const llegada = hora(i.hora_llegada), salida = hora(i.hora_salida);
  if (!llegada || !salida) throw err('Indica la hora de llegada y la de salida.');
  if (salida <= llegada) throw err('La hora de salida debe ser después de la llegada.');
  const dia = fecha(i.fecha_inicio);
  if (!dia) throw err('Indica el día de la asistencia.');
  return { dirigido, llegada, salida, reposo: null, fi: dia, ff: dia };
}
