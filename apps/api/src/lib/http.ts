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
  console.error('[api] error no controlado', resumenError(e));
  avisarError(donde, resumenError(e));
  return NextResponse.json<ApiError>({ error: 'Error interno del servidor' }, { status: 500 });
}

/**
 * IP del visitante = seg_ip() del CRM. En SmarterASP, iisnode (enableXFF="true" en web.config) AGREGA la IP real de la
 * conexión al final de X-Forwarded-For; lo que venga antes lo puede escribir el propio visitante, así que se toma el
 * último valor. Sin ese encabezado (desarrollo), x-real-ip o null.
 */
export function ipDe(req: Request): string | null {
  const xf = req.headers.get('x-forwarded-for');
  const ultimo = xf?.split(',').map((x) => x.trim()).filter(Boolean).pop();
  return (ultimo || req.headers.get('x-real-ip') || null)?.slice(0, 45) ?? null;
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
