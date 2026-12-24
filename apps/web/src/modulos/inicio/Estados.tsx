import { createContext, useContext } from 'react';
import { Boton, Icono, Vacio, Tarjeta } from '@/kit';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { FALLO, PANEL, PRINCIPAL, PULSO } from './clases';

/** Bloque del esqueleto: misma forma y radio que las tarjetas, sobre el fondo suave. */
const ESQ = 'rounded-2xl bg-muted';

/** «Reintentar» de cada bloque: vuelve a pedir el panel (la API no guarda en caché lo que falló). */
export const ReintentarCtx = createContext<(() => void) | null>(null);

/**
 * Estados del panel (auditoría final: nada de carga infinita ni saltos):
 * - Esqueleto con la misma forma que el contenido (cabecera, frase, 4 KPIs, gráfica + Hoy).
 * - FalloBloque: solo el bloque que falló, con «Reintentar»; los demás se ven.
 * - SinInformacion: el usuario no tiene permiso para ningún bloque (aviso del PHP).
 */
export function Esqueleto() {
  return (
    <div className={PANEL} aria-busy="true" aria-label="Cargando el panel">
      <Skeleton className={cn(ESQ, 'h-16')} />
      <div className={PULSO}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} className={cn(ESQ, 'h-23')} />)}</div>
      <div className={PRINCIPAL}><Skeleton className={cn(ESQ, 'h-75')} /><Skeleton className={cn(ESQ, 'h-75')} /></div>
    </div>
  );
}

export function FalloBloque({ titulo, error, onReintentar: propio }: { titulo: string; error: string; onReintentar?: () => void }) {
  const ctx = useContext(ReintentarCtx), onReintentar = propio ?? ctx;
  return (
    <Tarjeta libre como="article" clase={FALLO} role="alert">
      <Icono n="triangle-alert" />
      <div><b>{titulo}: no se pudo cargar</b><small>{error}</small></div>
      {onReintentar && <Boton variante="ghost" tamano="sm" icono="refresh-cw" onClick={onReintentar}>Reintentar</Boton>}
    </Tarjeta>
  );
}

export function SinInformacion() {
  return (
    <Tarjeta libre como="div" clase="grid justify-items-center gap-1.5 px-4 py-8 text-center text-muted-foreground">
      <Vacio icono="lock" titulo="No hay información para mostrar"
        detalle="Tu usuario no tiene permiso para ver ningún bloque del panel. Pídele al administrador los permisos que necesites en Gestionar usuario." />
    </Tarjeta>
  );
}
