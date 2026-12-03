import { createContext, useContext } from 'react';
import { Boton, Icono, Vacio } from '@/kit';
import { PRINCIPAL, PULSO } from './clases';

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
    <div className="dsh-panel dsh-esq" aria-busy="true" aria-label="Cargando el panel">
      <div className="dsh-esq__b is-cab" />
      <div className="dsh-esq__b is-frase" />
      <div className={PULSO}>{[0, 1, 2, 3].map((i) => <div key={i} className="dsh-esq__b is-kpi" />)}</div>
      <div className={PRINCIPAL}><div className="dsh-esq__b is-graf" /><div className="dsh-esq__b is-graf" /></div>
    </div>
  );
}

export function FalloBloque({ titulo, error, onReintentar: propio }: { titulo: string; error: string; onReintentar?: () => void }) {
  const ctx = useContext(ReintentarCtx), onReintentar = propio ?? ctx;
  return (
    <article className="ck-card dsh-fallo" role="alert">
      <Icono n="triangle-alert" />
      <div><b>{titulo}: no se pudo cargar</b><small>{error}</small></div>
      {onReintentar && <Boton variante="ghost" tamano="sm" icono="refresh-cw" onClick={onReintentar}>Reintentar</Boton>}
    </article>
  );
}

export function SinInformacion() {
  return (
    <div className="ck-card dsh-sininfo">
      <Vacio icono="lock" titulo="No hay información para mostrar"
        detalle="Tu usuario no tiene permiso para ver ningún bloque del panel. Pídele al administrador los permisos que necesites en Gestionar usuario." />
    </div>
  );
}
