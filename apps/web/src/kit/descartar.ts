import { confirmar } from './avisos';

/**
 * La pregunta de descarte, una sola en todo el CRM (CMP-008, 28-dic-2026): el mismo título, los mismos botones y el
 * mismo color en cada modal, panel o formulario. `texto` dice qué se pierde («Se perderá lo que escribiste en la cita»).
 */
export const TEXTO_DESCARTE = 'Lo que escribiste no se ha guardado.';

export async function preguntarDescartar(texto = TEXTO_DESCARTE): Promise<boolean> {
  const r = await confirmar({ title: '¿Descartar los cambios?', text: texto,
    confirmButtonText: 'Descartar', cancelButtonText: 'Seguir editando', confirmButtonColor: 'danger' });
  return r.isConfirmed;
}
