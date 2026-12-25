/**
 * Direcciones de Historia clínica para el resto de la app (Pacientes, Médicos, Agenda…). El expediente es
 * /historia-clinica/:id; por paciente, la lista lo resuelve (?paciente=) y, si no tiene historia, ofrece crearla. La
 * consulta nueva o en curso se abre en el Consultorio.
 */
export interface OpcionesExp { nueva?: boolean; cita?: number | null; editar?: number; consulta?: number; tab?: string }
/**
 * Atender es siempre en el Consultorio (fcu-2): con cita, la consulta de la cita; sin cita, la del paciente (por su
 * historia o su ficha). `otra` abre un borrador nuevo aunque ya tenga uno.
 */
export const rutaAtender = (o: { cita?: number | null; hc?: number; paciente?: number; otra?: boolean }) => {
  const q = new URLSearchParams();
  if (o.cita) q.set('cita', String(o.cita));
  else if (o.hc) q.set('hc', String(o.hc));
  else if (o.paciente) q.set('paciente', String(o.paciente));
  if (o.otra) q.set('otra', '1');
  return `/consultorio/atender?${q}`;
};
export const rutaConsulta = (id: number) => `/consultorio/${id}`;
export const rutaExp = (id: number, o: OpcionesExp = {}) => {
  if (o.nueva) return rutaAtender({ cita: o.cita, hc: id });
  if (o.editar) return rutaConsulta(o.editar);
  const q = new URLSearchParams();
  if (o.consulta) (q.set('tab', 'consultas'), q.set('ver', String(o.consulta)));
  if (o.tab) q.set('tab', o.tab);
  const s = q.toString();
  return `/historia-clinica/${id}${s ? `?${s}` : ''}`;
};
/** Historia del paciente (o crearla); con `nueva`, la consulta en el Consultorio (con `cita`, la de esa cita). */
export const rutaHcPaciente = (pid: number, o: { nueva?: boolean; cita?: number | null } = {}) =>
  o.nueva ? rutaAtender({ cita: o.cita, paciente: pid }) : `/historia-clinica?paciente=${pid}`;
export const rutaHc = (hcId: number | null | undefined, pid: number, o: OpcionesExp = {}) => (hcId ? rutaExp(hcId, o) : rutaHcPaciente(pid, o));
