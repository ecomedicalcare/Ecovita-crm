import { confirmar } from '@/kit';

/**
 * Recalcular una corrida ya calculada rehace todos sus recibos con los datos de hoy: se pregunta antes (BTN-004, Carlos
 * 15-dic-2026). Calcular por primera vez no pregunta.
 */
export async function confirmarRecalculo(nombre: string) {
  const r = await confirmar({ title: `¿Recalcular la ${nombre}?`, icon: 'question', confirmButtonText: 'Recalcular',
    text: 'Se rehacen los recibos con los salarios, las novedades y los préstamos de hoy. Lo calculado antes se reemplaza.' });
  return r.isConfirmed;
}
