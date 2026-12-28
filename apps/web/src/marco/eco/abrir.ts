import type { ClaveRecorrido } from '@ecovita/shared';

/** eco-10 · Con qué se abre: una pregunta ya hecha o un recorrido. */
export interface PedidoEco { pregunta?: string; recorrido?: ClaveRecorrido }
/** Abre a Eco desde cualquier parte (botón de la cabecera, Ctrl+K). Va aparte para no traer el chat al inicio. */
export const abrirEco = () => window.dispatchEvent(new Event('eco:asistente'));
export const pedirEco = (detail: PedidoEco) => window.dispatchEvent(new CustomEvent<PedidoEco>('eco:asistente', { detail }));

let sigue: { clave: ClaveRecorrido; hasta: number } | null = null;
/** eco-17 · El punto de venta no lleva el marco: al entrar o salir de él cambia de Eco, y el recorrido lo retoma el que llega. */
export const seguirAlLlegar = (clave: ClaveRecorrido) => { sigue = { clave, hasta: Date.now() + 15_000 }; };
export const tomarSeguimiento = (): PedidoEco | null => { const s = sigue; sigue = null; return s && Date.now() < s.hasta ? { recorrido: s.clave } : null; };
