import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Une clases condicionales (clsx) y resuelve choques de Tailwind (tailwind-merge): la última clase de cada propiedad gana. */
export function cn(...entradas: ClassValue[]) {
  return twMerge(clsx(entradas));
}
