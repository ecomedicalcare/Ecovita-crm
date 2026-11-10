/**
 * Botón «Nueva cita» del menú (Ronda 12): si la página tiene cargado el modal de citas (agModal en el CRM), lo abre;
 * si no, lleva a la Agenda en vez de dar error. Cuando la Agenda se migre, su página registra aquí cómo abrir el modal.
 */
let abrirModal: (() => void) | null = null;

export function registrarNuevaCita(fn: (() => void) | null) {
  abrirModal = fn;
  return () => {
    if (abrirModal === fn) abrirModal = null;
  };
}

export const hayModalNuevaCita = () => abrirModal !== null;
export const abrirModalNuevaCita = () => abrirModal?.();
