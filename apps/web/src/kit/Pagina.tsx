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

export function CabeceraPagina({ icono, titulo, sub, acciones }: { icono: string; titulo: ReactNode; sub?: ReactNode; acciones?: ReactNode }) {
  return (
    <header className="ck-header">
      <div>
        <h1 className="ck-title"><span className="ck-title__ico"><Icono n={icono} /></span> {titulo}</h1>
        {sub && <p className="ck-sub">{sub}</p>}
      </div>
      {acciones && <div className="flex flex-wrap items-center gap-2 self-start">{acciones}</div>}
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
