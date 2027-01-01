import type { Topes } from '../ia/uso';
import { nombreEco } from './voz-ajustes';

/** eco-7 · Los dos topes de Eco: dólares al mes entre todos y preguntas por persona al día. Lo demás es de ia/uso.ts. */
export const topesEco = (a: { tope_mes: number; tope_dia: number }): Topes => ({ mes: a.tope_mes, dia: a.tope_dia, dice: {
  mes: async () => `La IA llegó a su tope de este mes. Lo que ${await nombreEco()} sabe sigue sin límite.`,
  dia: async () => `Ya hiciste tus ${a.tope_dia} preguntas a la IA de hoy. Mañana puedes seguir; lo que ${await nombreEco()} sabe no tiene límite.`,
} });
