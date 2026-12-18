import { confirmar } from '@/kit';

/**
 * doc-5a (BTN-001): ¿la ficha de correo abierta tiene cambios sin guardar? Lo consultan el cambio de correo, de sección y
 * de pestaña de Plantillas antes de cambiar, para no perder lo escrito sin aviso.
 */
let sucio = false;
export const marcarCambios = (v: boolean) => {
  sucio = v;
};
export async function puedeSalir(): Promise<boolean> {
  if (!sucio) return true;
  const ok = (
    await confirmar({
      title: 'Tienes cambios sin guardar',
      html: 'Si cambias de correo se pierde lo que escribiste. Guárdalo con «Guardar borrador» o cambia igual.',
      confirmButtonText: 'Cambiar igual',
    })
  ).isConfirmed;
  if (ok) sucio = false;
  return ok;
}
