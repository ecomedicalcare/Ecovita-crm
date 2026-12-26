import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Spinner } from '@/components/ui/spinner';
import { Icono } from './Icono';

/**
 * Botones del kit. Por dentro usan el Button de shadcn (components/ui/button.tsx, plan CSS propio tw-2b); la API no cambia.
 *   <Boton variante="primary" icono="plus">Nuevo</Boton>
 * Conservan las clases ck-btn y ck-btn--<variante> solo como ganchos de acomodo: las hojas de los módulos las usan para
 * ordenar o estirar botones. El aspecto lo dan las utilidades, que les ganan a esas hojas.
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
  /** Botón que abre algo o se enciende (Resumen, Filtros): gris hundido mientras está activo (aria-pressed). */
  presionado?: boolean;
  children?: ReactNode;
}

/** Gris cóncavo: el «presionado» común de todo el CRM, sin color de la paleta. */
export const PRESIONADO = 'border-border/60 bg-hondo shadow-hondo hover:bg-hondo';

const VARIANTE = {
  primary: 'default',
  ghost: 'outline',
  soft: 'soft',
  ok: 'ok',
  warn: 'aviso',
  danger: 'destructive',
  'danger-ghost': 'destructive-outline',
} as const;

export const clasesBoton = (variante: VarianteBoton = 'ghost', tamano?: 'sm' | 'lg', ocupado?: boolean) =>
  cn(
    buttonVariants({ variant: VARIANTE[variante], size: tamano ?? 'default' }),
    'ck-btn',
    `ck-btn--${variante}`,
    tamano && `ck-btn--${tamano}`,
    ocupado && 'is-busy pointer-events-none opacity-60',
  );

export function Boton({
  variante,
  tamano,
  icono,
  ocupado,
  presionado,
  className = '',
  children,
  type = 'button',
  ...resto
}: PropsBoton) {
  return (
    <button
      type={type}
      data-slot="button"
      className={cn(clasesBoton(variante, tamano, ocupado), presionado && PRESIONADO, className)}
      aria-busy={ocupado || undefined}
      aria-pressed={presionado ?? undefined}
      {...resto}
      // FRM-001: ocupado también desactiva, para que Enter no vuelva a enviar el formulario mientras va la petición
      disabled={ocupado || resto.disabled}
    >
      {ocupado ? <Spinner aria-label="Procesando" /> : icono && <Icono n={icono} />}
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
  // Pantalla de la app (empieza con «/», sin pestaña nueva ni descarga): navega con el enrutador, sin recargar
  if (resto.href?.startsWith('/') && !resto.target && resto.download === undefined) {
    const { href, ...otros } = resto;
    return (
      <Link to={href} data-slot="button" className={cn(clasesBoton(variante, tamano), className)} {...otros}>
        {icono && <Icono n={icono} />}
        {children}
      </Link>
    );
  }
  return (
    <a data-slot="button" className={cn(clasesBoton(variante, tamano), className)} {...resto}>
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
  /** Si lleva a una pantalla de la app, es un enlace (se puede abrir en otra pestaña). */
  href?: string;
}

export function BotonIcono({ icono, etiqueta, tono, href, className = '', type = 'button', ...resto }: PropsBotonIcono) {
  const clase = `ck-iconbtn ${tono ? `ck-iconbtn--${tono}` : ''} ${className}`;
  if (href)
    return (
      <Link to={href} className={clase} aria-label={etiqueta} title={etiqueta}>
        <Icono n={icono} />
      </Link>
    );
  return (
    <button
      type={type}
      className={clase}
      aria-label={etiqueta}
      title={etiqueta}
      {...resto}
    >
      <Icono n={icono} />
    </button>
  );
}
