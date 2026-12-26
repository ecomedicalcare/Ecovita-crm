import type { ClaveRecorrido } from '@ecovita/shared';

/** eco-10 · Con qué se abre: una pregunta ya hecha o un recorrido. */
export interface PedidoEco { pregunta?: string; recorrido?: ClaveRecorrido }
/** Abre a Eco desde cualquier parte (botón de la cabecera, Ctrl+K). Va aparte para no traer el chat al inicio. */
export const abrirEco = () => window.dispatchEvent(new Event('eco:asistente'));
export const pedirEco = (detail: PedidoEco) => window.dispatchEvent(new CustomEvent<PedidoEco>('eco:asistente', { detail }));
