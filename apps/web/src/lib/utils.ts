import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// Clases propias de estilos/tokens.css que tailwind-merge debe conocer para no borrar la que no corresponde:
// `bg-degradado` es una imagen de fondo (convive con `bg-primary`, que es el color) y `shadow-boton…` son sombras.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'bg-image': ['bg-degradado'],
      shadow: ['shadow-boton', 'shadow-boton-hover', 'shadow-peligro', 'shadow-card', 'shadow-card-hover'],
    },
  },
});

/** Une clases condicionales (clsx) y resuelve choques de Tailwind (tailwind-merge): la última clase de cada propiedad gana. */
export function cn(...entradas: ClassValue[]) {
  return twMerge(clsx(entradas));
}
