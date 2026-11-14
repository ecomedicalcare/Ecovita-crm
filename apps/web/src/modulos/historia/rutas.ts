/**
 * Direcciones de Historia clínica para el resto de la app (Pacientes, Médicos, Agenda…). El expediente es
 * /historia-clinica/:id; por paciente, la lista lo resuelve (?paciente=) y, si no tiene historia, ofrece crearla.
 */
export interface OpcionesExp { nueva?: boolean; cita?: number | null; editar?: number; consulta?: number; tab?: string }
export const rutaExp = (id: number, o: OpcionesExp = {}) => {
  const q = new URLSearchParams();
  if (o.nueva) q.set('consulta', 'nueva');
  if (o.cita) q.set('cita', String(o.cita));
  if (o.editar) q.set('consulta', String(o.editar));
  if (o.consulta) (q.set('tab', 'consultas'), q.set('ver', String(o.consulta)));
  if (o.tab) q.set('tab', o.tab);
  const s = q.toString();
  return `/historia-clinica/${id}${s ? `?${s}` : ''}`;
};
/** Historia del paciente (o crearla): con `nueva`, abre (o crea y abre) la consulta; con `cita`, la vincula. */
export const rutaHcPaciente = (pid: number, o: { nueva?: boolean; cita?: number | null } = {}) =>
  `/historia-clinica?paciente=${pid}${o.nueva ? '&nueva=1' : ''}${o.cita ? `&cita=${o.cita}` : ''}`;
export const rutaHc = (hcId: number | null | undefined, pid: number, o: OpcionesExp = {}) => (hcId ? rutaExp(hcId, o) : rutaHcPaciente(pid, o));
