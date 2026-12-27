import type { ReactNode } from 'react';
import { Icono } from './Icono';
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
  if (q.cargando) return <>{cargando ?? <div className="ck-skel animable:animate-esqueleto-entra" aria-busy="true" role="status" aria-label="Cargando"><div className="ck-skel__bar" /><div className="ck-skel__bar" /></div>}</>;
  if (vacio) return <Vacio {...vacio} />;
  return <>{children}</>;
}

/** Línea discreta «No se pudo cargar · Reintentar» para bloques secundarios. */
export function FalloLinea({ mensaje = 'No se pudo cargar', onReintentar }: { mensaje?: string; onReintentar?: () => unknown }) {
  return (
    <p className="ck-fallo-linea" role="status">
      <Icono n="circle-alert" /> {mensaje}
      {onReintentar && <> · <button type="button" className="ck-enlace" onClick={() => void onReintentar()}>Reintentar</button></>}
    </p>
  );
}

/** «Reintentar» del kit para un error de carga (EST-002): úsalo en el `extra` de Vacio. */
export function Reintentar({ fn }: { fn?: () => unknown }) {
  if (!fn) return null;
  return <button type="button" className="ck-btn ck-btn--ghost ck-btn--sm" data-ck-retry onClick={() => void fn()}><Icono n="rotate-ccw" /> Reintentar</button>;
}
