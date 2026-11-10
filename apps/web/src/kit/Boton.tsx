import type { ButtonHTMLAttributes } from 'react';

/**
 * Botón del kit visual: equivale a `ck-btn` del CRM PHP (assets/css/components/crm-kit.css).
 * Variantes iguales a las del CRM: primary, soft, ghost; tamaño sm.
 * Regla: ningún módulo escribe botones con estilos sueltos; usa este componente.
 */
type Variante = 'primary' | 'soft' | 'ghost' | 'base';

const VARIANTES: Record<Variante, string> = {
  primary: 'bg-marca text-white',
  soft: 'bg-marca-suave text-marca',
  ghost: 'bg-transparent text-texto-suave hover:bg-marca-suave/60',
  base: 'border border-borde bg-superficie',
};

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante;
  pequeno?: boolean;
  cargando?: boolean;
}

export function Boton({ variante = 'base', pequeno, cargando, disabled, className = '', children, ...resto }: Props) {
  return (
    <button
      type="button"
      disabled={disabled || cargando}
      className={`ck-btn ${VARIANTES[variante]} ${pequeno ? 'px-3 py-1 text-xs' : ''} ${className}`}
      {...resto}
    >
      {children}
    </button>
  );
}
