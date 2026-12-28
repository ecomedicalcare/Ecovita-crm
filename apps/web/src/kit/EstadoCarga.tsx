import type { ReactNode } from 'react';
import { Icono } from './Icono';
import { Cargando } from './Marcas';
import { Vacio } from './piezas';

/**
 * Estado de carga de un bloque (auditoría de carga #2, 26-nov-2026): cargando → esqueleto, error → mensaje y «Reintentar»,
 * vacío → estado vacío; si no, el contenido. Así ningún bloque se queda girando para siempre cuando su consulta falla.
 * `secundario` (pulsos, avisos, resúmenes): el error es una sola línea discreta en vez de la tarjeta grande.
 */
/** Lo que devuelve `useConsulta` (lib/consulta.ts). */
export interface EstadoConsulta { cargando: boolean; error: string | null; recargar?: () => unknown }

export function EstadoCarga({ q, vacio, cargando, secundario, titulo = 'No se pudo cargar', children }: {
  q: EstadoConsulta;
  vacio?: { icono: string; titulo: string; detalle?: string } | false;
  cargando?: ReactNode;
  secundario?: boolean;
  titulo?: string;
  children?: ReactNode;
}) {
  if (q.error) return secundario
    ? <FalloLinea mensaje={titulo} onReintentar={q.recargar} />
    : <Vacio error icono="circle-x" titulo={titulo} detalle={q.error} extra={<Reintentar fn={q.recargar} />} />;
  if (q.cargando) return <>{cargando ?? <Cargando n={2} />}</>;
  if (vacio) return <Vacio {...vacio} />;
  return <>{children}</>;
}

/** Línea discreta «No se pudo cargar · Reintentar» para bloques secundarios (antes kit/estilos/19-estado-carga.css). */
const FALLO =
  'my-1.25 flex min-w-0 flex-wrap items-center gap-1.25 text-pz-82 text-muted-foreground [overflow-wrap:anywhere] [&_svg]:size-3.75 [&_svg]:flex-none [&_svg]:text-destructive';
const ENLACE =
  'cursor-pointer rounded-graf-6 border-0 bg-transparent px-0.5 py-0.5 font-semibold text-foreground underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marca';
export function FalloLinea({ mensaje = 'No se pudo cargar', onReintentar }: { mensaje?: string; onReintentar?: () => unknown }) {
  return (
    <p className={FALLO} role="status">
      <Icono n="circle-alert" /> {mensaje}
      {onReintentar && <> · <button type="button" className={ENLACE} onClick={() => void onReintentar()}>Reintentar</button></>}
    </p>
  );
}

/** «Reintentar» del kit para un error de carga (EST-002): úsalo en el `extra` de Vacio. */
export function Reintentar({ fn }: { fn?: () => unknown }) {
  if (!fn) return null;
  return <button type="button" className="ck-btn ck-btn--ghost ck-btn--sm" data-ck-retry onClick={() => void fn()}><Icono n="rotate-ccw" /> Reintentar</button>;
}
