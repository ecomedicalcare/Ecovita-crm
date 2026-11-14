import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icono } from './Icono';

/**
 * Botones del kit: generan las mismas clases que el CRM PHP (crm-kit.css §2).
 *   <Boton variante="primary" icono="plus">Nuevo</Boton>   → .ck-btn.ck-btn--primary
 *   <BotonIcono icono="pencil" tono="danger" etiqueta="Borrar" />   → .ck-iconbtn.ck-iconbtn--danger
 * Regla: ningún módulo dibuja botones con estilos propios.
 */
export type VarianteBoton = 'primary' | 'ghost' | 'soft' | 'ok' | 'warn' | 'danger' | 'danger-ghost';

interface PropsBoton extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: VarianteBoton;
  tamano?: 'sm' | 'lg';
  icono?: string;
  /** Equivale a `.is-busy` (semitransparente y sin clics mientras guarda). */
  ocupado?: boolean;
  children?: ReactNode;
}

export const clasesBoton = (variante: VarianteBoton = 'ghost', tamano?: 'sm' | 'lg', ocupado?: boolean) =>
  ['ck-btn', `ck-btn--${variante}`, tamano && `ck-btn--${tamano}`, ocupado && 'is-busy'].filter(Boolean).join(' ');

export function Boton({ variante, tamano, icono, ocupado, className = '', children, type = 'button', ...resto }: PropsBoton) {
  return (
    <button type={type} className={`${clasesBoton(variante, tamano, ocupado)} ${className}`} aria-busy={ocupado || undefined} {...resto}>
      {icono && <Icono n={icono} />}
      {children}
    </button>
  );
}

/** Enlace con aspecto de botón (`<a class="ck-btn">`). */
export function BotonEnlace({
  variante,
  tamano,
  icono,
  className = '',
  children,
  ...resto
}: AnchorHTMLAttributes<HTMLAnchorElement> & { variante?: VarianteBoton; tamano?: 'sm' | 'lg'; icono?: string }) {
  // Pantalla de la app (empieza con «/» y sin pestaña nueva): navega con el enrutador, sin recargar
  if (resto.href?.startsWith('/') && !resto.target) {
    const { href, ...otros } = resto;
    return (
      <Link to={href} className={`${clasesBoton(variante, tamano)} ${className}`} {...otros}>
        {icono && <Icono n={icono} />}
        {children}
      </Link>
    );
  }
  return (
    <a className={`${clasesBoton(variante, tamano)} ${className}`} {...resto}>
      {icono && <Icono n={icono} />}
      {children}
    </a>
  );
}

interface PropsBotonIcono extends ButtonHTMLAttributes<HTMLButtonElement> {
  icono: string;
  /** Texto para lectores de pantalla y tooltip (obligatorio: el botón solo tiene ícono). */
  etiqueta: string;
  tono?: 'ok' | 'warn' | 'danger';
}

export function BotonIcono({ icono, etiqueta, tono, className = '', type = 'button', ...resto }: PropsBotonIcono) {
  return (
    <button
      type={type}
      className={`ck-iconbtn ${tono ? `ck-iconbtn--${tono}` : ''} ${className}`}
      aria-label={etiqueta}
      title={etiqueta}
      {...resto}
    >
      <Icono n={icono} />
    </button>
  );
}
