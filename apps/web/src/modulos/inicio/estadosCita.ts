/** Estados de cita del panel: su nombre y el color semántico del kit. */
export const ESTADO_CITA: Record<string, [string, string]> = {
  pendiente: ['Pendientes', '--ck-warn'], confirmada: ['Confirmadas', '--ck-info'], completada: ['Completadas', '--ck-ok'], cancelada: ['Canceladas', '--ck-danger'],
  no_show: ['No asistió', '--ck-muted'], otros: ['Otros', '--ck-line'],
};
