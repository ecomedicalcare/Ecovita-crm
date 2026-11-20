import type { DatosFormPaciente } from '@ecovita/shared';

/** Utilidades del formulario (pacientes-form.js): edad en vivo, máscaras, progreso del expediente y pasos completos. */
export type Form = Omit<DatosFormPaciente, 'confirmarDuplicado' | 'fromCita'>;

export const VACIO: Form = {
  nombre: '', apellido: '', sexo: 'Otro', docTipo: 'cedula', cedula: '', pasaporte: '', fechaNacimiento: '', nacionalidad: '', telefono: '', telefono2: '',
  email: '', direccion: '', notas: '', empresaId: null, cargo: '', area: '', esMenor: false, tutorNombre: '', tutorParentesco: '', tutorCedula: '', tutorTelefono: '',
  tipoSangre: 'Desconocido', estadoCivil: 'soltero', ocupacion: '', seguroMedico: '', numeroPoliza: '',
};

const pl = (k: number, a: string, b: string) => `${k} ${k === 1 ? a : b}`;
/** Edad exacta para mostrar («3 años», «1 año y 2 meses», «5 meses», «12 días»). null si la fecha no sirve. */
export function edad(fn: string): { y: number; txt: string } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fn)) return null;
  const n = new Date(`${fn}T00:00:00`);
  const h = new Date();
  h.setHours(0, 0, 0, 0);
  if (Number.isNaN(n.getTime()) || n > h) return null;
  let y = h.getFullYear() - n.getFullYear();
  let m = h.getMonth() - n.getMonth();
  let d = h.getDate() - n.getDate();
  if (d < 0) (m--, (d += new Date(h.getFullYear(), h.getMonth(), 0).getDate()));
  if (m < 0) (y--, (m += 12));
  const txt = y >= 2 ? pl(y, 'año', 'años') : y === 1 ? pl(1, 'año', 'años') + (m ? ` y ${pl(m, 'mes', 'meses')}` : '') : m >= 1 ? pl(m, 'mes', 'meses') : pl(d, 'día', 'días');
  return { y, txt };
}

const dig = (s: string) => s.replace(/\D/g, '');
/** 000-0000000-0 mientras se escribe; si tiene letras o más de 11 dígitos se respeta lo escrito (pasaporte, etc.). */
export function mascaraCedula(v: string): string {
  const d = dig(v);
  if (/[A-Za-z]/.test(v) || d.length > 11) return v;
  return d.length <= 3 ? d : d.length <= 10 ? `${d.slice(0, 3)}-${d.slice(3)}` : `${d.slice(0, 3)}-${d.slice(3, 10)}-${d.slice(10)}`;
}
/** 809-000-0000 mientras se escribe (no toca números con + ni letras). */
export function mascaraTel(v: string): string {
  if (/[^\d\s()+-]/.test(v) || v.trim().startsWith('+')) return v;
  const d = dig(v);
  if (d.length > 10) return v;
  return d.length <= 3 ? d : d.length <= 6 ? `${d.slice(0, 3)}-${d.slice(3)}` : `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
}

export const esMenor = (f: Form) => {
  const e = edad(f.fechaNacimiento);
  return e ? e.y < 18 : f.esMenor;
};
export const tieneDoc = (f: Form) => f.docTipo === 'ninguno' || (f.docTipo === 'pasaporte' ? !!f.pasaporte.trim() : !!f.cedula.trim());

/** Progreso del expediente mientras se escribe, con lo que falta y qué pasos están completos. */
export function progreso(f: Form, foto: boolean) {
  const e = edad(f.fechaNacimiento);
  const sangre = f.tipoSangre !== 'Desconocido';
  const items: [string, number, boolean][] = [
    ['nombre y apellido', 20, !!(f.nombre.trim() && f.apellido.trim())], ['fecha de nacimiento', 15, !!e], ['documento', 15, tieneDoc(f)],
    ['teléfono', 15, !!f.telefono.trim()], ['correo', 10, !!f.email.trim()], ['dirección', 10, !!f.direccion.trim()], ['tipo de sangre', 5, sangre], ['foto', 10, foto],
  ];
  const pct = items.reduce((a, i) => a + (i[2] ? i[1] : 0), 0);
  const faltan = items.filter((i) => !i[2]).map((i) => i[0]);
  const texto = !faltan.length ? '¡Todo listo! Expediente completo.'
    : f.nombre.trim() && f.apellido.trim() ? `Falta: ${faltan.slice(0, 3).join(', ')}${faltan.length > 3 ? '…' : ''}` : 'Empieza por el nombre.';
  const hecho: Record<string, boolean> = {
    identidad: !!(f.nombre.trim() && f.apellido.trim() && e), documento: tieneDoc(f), menor: !!f.tutorNombre.trim(), contacto: !!f.telefono.trim(),
    clinico: sangre || !!f.seguroMedico.trim(), notas: !!f.notas.trim(),
  };
  return { pct, texto, hecho };
}
