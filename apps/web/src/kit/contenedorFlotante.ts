import { createContext, useContext } from 'react';

/**
 * Dónde se dibujan los calendarios, horas y listas desplegables (Radix) que se abren dentro de un modal del kit: dentro del
 * propio diálogo, para que el lector de pantalla los encuentre (el diálogo es aria-modal) y el Tab no se escape.
 * Fuera de un modal es null y van al <body> como siempre.
 */
export const ContenedorFlotante = createContext<HTMLElement | null>(null);
export const useContenedorFlotante = () => useContext(ContenedorFlotante) ?? undefined;
