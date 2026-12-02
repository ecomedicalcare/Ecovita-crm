import type { ResultadoDup } from '@ecovita/shared';
import { confirmar } from '@/kit';

/**
 * ag-1b: al cobrar una cita sin ficha, si el paciente parece ya registrado se pregunta antes de crearle otra (como
 * «resolverAntesDeGuardar» del PHP). Devuelve lo que se manda con el cobro, o null si se vuelve atrás.
 */
export async function preguntarDuplicado(
  d: ResultadoDup,
): Promise<{ usar_paciente_id: number } | { no_es_duplicado: true } | null> {
  const p = d.coincidencias[0];
  if (!p) return { no_es_duplicado: true };
  const datos = [p.codigo, p.cedula || p.pasaporte, p.telefono].filter(Boolean).join(' · ');
  const r = await confirmar({
    icon: 'question',
    title: '¿Es el mismo paciente?',
    text: `${p.nombreCompleto}${datos ? ` (${datos})` : ''}. ${p.razon}. Si es la misma persona, la cita se cobra en su ficha y no se crea otra.`,
    showDenyButton: true,
    confirmButtonText: 'Sí, usar este paciente',
    denyButtonText: 'No, es otra persona',
    cancelButtonText: 'Volver',
    focusCancel: false,
  });
  if (r.isConfirmed) return { usar_paciente_id: p.id };
  if (r.isDenied) return { no_es_duplicado: true };
  return null;
}
