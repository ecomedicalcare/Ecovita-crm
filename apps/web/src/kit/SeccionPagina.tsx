import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import { cn } from '@/lib/utils';
import { Icono } from './Icono';

/**
 * Sección de una página: su ícono, el título en mayúsculas y, a la derecha o al lado, su extra. Vivía en Pacientes, pero
 * también la usan Base de datos y Migración (Parte B, M1 de Pacientes, 25-dic-2026). `clase` ajusta el margen: dentro de
 * una `Pagina` el aire entre secciones ya lo pone la página (`mb-0`).
 */
export function Seccion({ ico, titulo, extra, ancla, clase, children }: {
  ico: string; titulo: string; extra?: ReactNode; ancla?: RefObject<HTMLElement | null>; clase?: string; children: ReactNode;
}) {
  return (
    <section className={cn('ck-sec', clase)} ref={ancla} aria-label={titulo}>
      <div className="ck-sec__head">
        <span className="ck-sec__ico" aria-hidden="true"><Icono n={ico} /></span>
        <h2>{titulo}</h2>
        {extra}
      </div>
      {children}
    </section>
  );
}

/** «En vivo · hace N s»: se pone ámbar si pasan más de 90 s sin sincronizar. Solo se redibuja él. */
export function EnVivo({ desde }: { desde: number }) {
  const [, tic] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => tic((x) => x + 1), 5000);
    return () => window.clearInterval(t);
  }, []);
  const s = Math.max(0, Math.round((Date.now() - desde) / 1000));
  const txt = s < 5 ? 'ahora' : s < 60 ? `hace ${s} s` : `hace ${Math.floor(s / 60)} min`;
  return (
    <span className={cn('ck-live ck-sec__end', s > 90 && 'is-stale')} title="Los datos se actualizan solos cada pocos segundos">
      <i className="ck-live__dot" /> En vivo · {txt}
    </span>
  );
}
