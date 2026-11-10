import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import type { ApiError } from '@ecovita/shared';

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
export function responderError(e: unknown) {
  if (e instanceof HttpError) {
    return NextResponse.json<ApiError>({ error: e.message, codigo: e.codigo }, { status: e.status });
  }
  if (e instanceof ZodError) {
    return NextResponse.json<ApiError>(
      { error: 'Datos inválidos', codigo: 'validacion', detalles: e.flatten().fieldErrors },
      { status: 422 },
    );
  }
  console.error('[api] error no controlado', e);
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
