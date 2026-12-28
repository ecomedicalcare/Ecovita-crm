import { ipDeEncabezados, proxiesConfianza } from './ip';
import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import type { ApiError } from '@ecovita/shared';
import { avisarError } from './alerta';

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly codigo?: string,
  ) {
    super(message);
  }
}

export function json<T>(datos: T, init?: ResponseInit) {
  return NextResponse.json(datos, init);
}

/** Convierte cualquier error en una respuesta JSON sin filtrar detalles internos. */
export function responderError(e: unknown, donde = 'API') {
  if (e instanceof HttpError) {
    return NextResponse.json<ApiError>({ error: e.message, codigo: e.codigo }, { status: e.status });
  }
  if (e instanceof ZodError) {
    return NextResponse.json<ApiError>(
      { error: 'Datos inválidos', codigo: 'validacion', detalles: e.flatten().fieldErrors },
      { status: 422 },
    );
  }
  // SEG-C-014 (auditoría 27-dic-2026): un id fuera de rango o con letras (/pacientes/99999999999999999999) lo rechazaba
  // PostgreSQL con 500 y mandaba el correo de aviso; cualquiera podía llenar el buzón. Es un dato malo de quien pide: 400.
  const codigoPg = (e as { code?: unknown } | null)?.code;
  if (codigoPg === '22003' || codigoPg === '22P02') {
    console.warn('[api] dato fuera de rango o con formato inválido', donde);
    return NextResponse.json<ApiError>({ error: 'Uno de los datos no es válido. Revísalo e inténtalo de nuevo.', codigo: 'dato_invalido' }, { status: 400 });
  }
  console.error('[api] error no controlado', resumenError(e));
  avisarError(donde, resumenError(e));
  return NextResponse.json<ApiError>({ error: 'Error interno del servidor' }, { status: 500 });
}

/**
 * IP del visitante = seg_ip() del CRM. Ver lib/ip.ts (SEG-L-001): la última IP válida de X-Forwarded-For que no sea de un
 * proxy de confianza. x-real-ip solo cuenta fuera de producción (desarrollo, pruebas): en producción lo escribiría el
 * propio visitante.
 */
export function ipDe(req: Request): string | null {
  const respaldo = process.env.NODE_ENV === 'production' ? null : req.headers.get('x-real-ip');
  return ipDeEncabezados(req.headers.get('x-forwarded-for'), proxiesConfianza(), respaldo);
}

/**
 * Lo que se escribe en el registro del servidor de un error inesperado: tipo, código, tabla, columna y restricción de
 * PostgreSQL y la pila. Nunca `detail`, `where` ni los parámetros de la consulta, que pueden traer valores de columnas
 * (nombres, cédulas, diagnósticos). Auditoría R-04.
 */
/** Auditoría etapa 1 #24: para contadores y datos de adorno que no deben tumbar la pantalla. Devuelve el valor por
 * defecto, pero deja el error en el registro del servidor (antes `.catch(() => null)` lo perdía). */
export const anotar = <T,>(donde: string, porDefecto: T) => (e: unknown): T => { console.error(`[${donde}]`, resumenError(e)); return porDefecto; };

export function resumenError(e: unknown) {
  if (!(e instanceof Error)) return { tipo: typeof e };
  const pg = e as Error & { code?: string; table?: string; column?: string; constraint?: string; schema?: string; routine?: string };
  return {
    tipo: e.name, mensaje: pg.code ? `PostgreSQL ${pg.code}` : e.message.slice(0, 300), codigo: pg.code, esquema: pg.schema, tabla: pg.table,
    columna: pg.column, restriccion: pg.constraint, rutina: pg.routine, pila: e.stack?.split('\n').slice(1, 6).join('\n'),
  };
}
