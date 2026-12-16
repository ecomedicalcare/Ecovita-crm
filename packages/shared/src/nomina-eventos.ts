import { filaRelojSchema, type FilaReloj } from './nomina-relojes.js';

/**
 * pon-3b · eventos HTTP (propuesta-ponche §6): relojes que mandan cada marca como JSON a una dirección (Hikvision con
 * «HTTP listening» / ISAPI, Dahua con «subir eventos», Suprema y otros con webhook). Cada marca trae su forma de nombrar
 * las cosas. Por eso aquí no se mira la marca del reloj: se busca en el JSON el código de la persona, la hora y, si viene,
 * la tecla. Lo que no es una marca (latidos, puertas, alarmas, intentos fallidos) se ignora sin error, porque el reloj
 * reintenta si no le responden 200.
 */
const CLAVES_CODIGO = ['employeeNoString', 'employeeNo', 'UserID', 'userID', 'userId', 'PersonID', 'personId', 'pin', 'PIN', 'user_id'];
const CLAVES_HORA = ['dateTime', 'DateTime', 'time', 'Time', 'CreateTime', 'createTime', 'UTC', 'timestamp', 'eventTime'];
const CLAVES_TECLA = ['attendanceStatus', 'AttendanceState', 'attendanceState', 'Type', 'direction', 'inOut'];
/** Tope de objetos revisados por evento: un JSON raro o enorme no frena al servidor. */
const TOPE = 200;

type Obj = Record<string, unknown>;
const esObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const primero = (o: Obj, claves: string[]) => claves.map((k) => o[k]).find((v) => v !== undefined && v !== null && v !== '');

/** Hora del evento a texto que entiende filaRelojSchema: un número es epoch (s o ms, UTC); un texto se deja como viene. */
function horaDe(v: unknown): string | null {
  if (typeof v === 'number' && Number.isFinite(v) && v > 0) return new Date(v > 1e12 ? v : v * 1000).toISOString();
  if (typeof v === 'string' && /^\d{9,13}$/.test(v.trim())) return horaDe(Number(v.trim()));
  return typeof v === 'string' && v.trim() ? v.trim() : null;
}

/** Un evento que el reloj marca como fallido (Hikvision majorEventType ≠ 5, Dahua Status 0) no es una marca. */
function fallido(o: Obj): boolean {
  if (o.majorEventType !== undefined && Number(o.majorEventType) !== 5) return true;
  return o.Status !== undefined && Number(o.Status) === 0;
}

/**
 * Las marcas que trae un evento. Recorre el JSON: cada objeto con un código de persona es una marca; la hora y la tecla se
 * toman de ese objeto o, si no las tiene, del objeto que lo contiene (Hikvision pone la hora fuera de AccessControllerEvent).
 */
export function leerEventoHttp(cuerpo: unknown): FilaReloj[] {
  const filas: FilaReloj[] = [];
  let vistos = 0;
  const visitar = (v: unknown, padre: Obj | null, hondo: number) => {
    if (hondo > 5 || ++vistos > TOPE) return;
    if (Array.isArray(v)) { v.forEach((x) => visitar(x, padre, hondo + 1)); return; }
    if (!esObj(v)) return;
    const codigo = primero(v, CLAVES_CODIGO);
    if (codigo !== undefined && (typeof codigo === 'string' || typeof codigo === 'number')) {
      if (fallido(v) || (padre && fallido(padre))) return;
      const hora = horaDe(primero(v, CLAVES_HORA) ?? (padre ? primero(padre, CLAVES_HORA) : undefined));
      const tecla = primero(v, CLAVES_TECLA) ?? (padre ? primero(padre, CLAVES_TECLA) : undefined);
      const r = filaRelojSchema.safeParse({ codigo: String(codigo), hora: hora ?? '', estado: tecla === 'undefined' ? null : tecla });
      if (r.success) filas.push(r.data);
      return;
    }
    Object.values(v).forEach((x) => visitar(x, v, hondo + 1));
  };
  visitar(cuerpo, null, 0);
  return filas;
}

/** Texto de una parte del envío (JSON suelto o una parte de un formulario multipart) a objeto; si no es JSON, null. */
export function jsonDe(texto: string): unknown {
  const t = texto.trim();
  if (!t.startsWith('{') && !t.startsWith('[')) return null;
  try { return JSON.parse(t); } catch { return null; }
}
