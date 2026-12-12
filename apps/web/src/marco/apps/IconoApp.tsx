import { IconoLucide } from '@/kit';
import { cn } from '@/lib/utils';
import { claseApp } from './colores';

/**
 * Ícono de un módulo con su color propio (A2, Carlos 12-dic-2026): pastilla con degradado, ícono blanco y sombra
 * ligera (`ico-app`, estilos/tokens-apps.css). Se levanta al pasar o con foco si un padre lleva `group/app`.
 * `chico` = 32 px del encabezado del celular; normal = 56 px de la rejilla de Apps.
 */
export function IconoApp({ clave, icono, chico = false, className }: { clave: string; icono: string; chico?: boolean; className?: string }) {
  return (
    <span aria-hidden="true" className={cn('ico-app shrink-0', claseApp(clave), chico ? 'size-8 rounded-md [&_svg]:size-4' : 'size-14 rounded-2xl [&_svg]:size-6', className)}>
      <IconoLucide n={icono} />
    </span>
  );
}
