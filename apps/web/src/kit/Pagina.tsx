import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Icono } from './Icono';

/**
 * Página de un módulo y su cabecera (criterios-homogeneidad §6; Parte B, M1 de Nómina, 23-dic-2026): título con su ícono,
 * una línea que dice para qué sirve y las acciones a la derecha. Mismo aspecto que `ck-page`/`ck-header`, sin que el
 * módulo escriba esas clases.
 */
export function Pagina({ clase, children }: { clase?: string; children: ReactNode }) {
  return <div className={cn('ck-page ck-apilado', clase)}>{children}</div>;
}

export function CabeceraPagina({ icono, titulo, sub, acciones, clase, claseTexto, claseSub, claseAcciones }: {
  icono: string; titulo: ReactNode; sub?: ReactNode; acciones?: ReactNode;
  /** Ajustes de la fila, del bloque del título, de la línea de abajo y de las acciones (Inicio los usa). */
  clase?: string; claseTexto?: string; claseSub?: string; claseAcciones?: string;
}) {
  return (
    <header className={cn('ck-header', clase)}>
      <div className={claseTexto}>
        <h1 className="ck-title"><span className="ck-title__ico" aria-hidden="true"><Icono n={icono} /></span> {titulo}</h1>
        {sub && <p className={cn('ck-sub', claseSub)}>{sub}</p>}
      </div>
      {acciones && <div className={cn('flex flex-wrap items-center gap-2 self-start', claseAcciones)}>{acciones}</div>}
    </header>
  );
}

/** Grupo de secciones apiladas con 24 px entre ellas (ESP-3). */
export function Apilado({ clase, como = 'div', children, ...resto }: { clase?: string; como?: 'div' | 'form' | 'section'; children: ReactNode }
  & Omit<ComponentProps<'form'>, 'className' | 'children' | 'ref'>) {
  // Un formulario también apila sus grupos con el mismo aire (como="form" lleva onSubmit y noValidate)
  const p = { className: cn('ck-apilado', clase), children };
  if (como === 'form') return <form {...resto} {...p} />;
  const r = resto as ComponentProps<'div'>;
  return como === 'section' ? <section {...(r as ComponentProps<'section'>)} {...p} /> : <div {...r} {...p} />;
}

/** Barra de guardar pegada abajo (formularios largos): estado a la izquierda y acciones a la derecha. */
export function BarraFija({ etiqueta, clase, children }: { etiqueta: string; clase?: string; children: ReactNode }) {
  return <div className={cn('ck-barra-fija', clase)} role="region" aria-label={etiqueta}>{children}</div>;
}
