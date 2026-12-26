import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import { Icono } from './Icono';

/**
 * Sección de la pantalla (ck-sec): ícono, título en mayúsculas y, a la derecha o al lado, su extra. Nació en Pacientes y la
 * usan también Base de datos, Migración e Historia; pasó al kit en la Parte B de Pacientes (25-dic-2026).
 */
export function Seccion({ ico, titulo, extra, ancla, children }: { ico: string; titulo: string; extra?: ReactNode; ancla?: RefObject<HTMLElement | null>; children: ReactNode }) {
  return (
    <section className="ck-sec" ref={ancla} aria-label={titulo}>
      <div className="ck-sec__head">
        <span className="ck-sec__ico"><Icono n={ico} /></span>
        <h2>{titulo}</h2>
        {extra}
      </div>
      {children}
    </section>
  );
}

/** «En vivo · hace N s» (pm-live): se pone ámbar si pasan más de 90 s sin sincronizar. Solo se redibuja él. */
export function EnVivo({ desde }: { desde: number }) {
  const [, tic] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => tic((x) => x + 1), 5000);
    return () => window.clearInterval(t);
  }, []);
  const s = Math.max(0, Math.round((Date.now() - desde) / 1000));
  const txt = s < 5 ? 'ahora' : s < 60 ? `hace ${s} s` : `hace ${Math.floor(s / 60)} min`;
  return (
    <span className={`ck-live ck-sec__end${s > 90 ? ' is-stale' : ''}`} title="Los datos se actualizan solos cada pocos segundos">
      <i className="ck-live__dot" /> En vivo · {txt}
    </span>
  );
}

/** «En vivo» sin contador, para lo que se refresca solo en su propio ritmo (PACS cada minuto; Parte B, 26-dic-2026). */
export function EnVivoFijo({ titulo }: { titulo: string }) {
  return <span className="ck-live" title={titulo}><span className="ck-live__dot" aria-hidden="true" /><span>En vivo</span></span>;
}
