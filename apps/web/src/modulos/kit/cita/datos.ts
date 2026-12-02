/** Datos ficticios de las propuestas de «Nueva cita» (ningún paciente real). */
export const MEDICOS = [
  { valor: '0', etiqueta: 'Sin asignar' },
  { valor: '1', etiqueta: 'Dra. Ana Médica Ficticia · Medicina general' },
  { valor: '2', etiqueta: 'Dr. Luis Médico Demo · Ginecología' },
];

export const ESTUDIOS = [
  { nombre: 'Consulta general', costo: 2500, min: 30 },
  { nombre: 'Sonografía abdominal', costo: 3800, min: 20 },
];

export const LIBRES = ['08:00', '08:30', '09:00', '10:30', '11:00', '14:00', '14:30', '15:30', '16:30', '17:00'];

export const dinero = (n: number) =>
  `RD$ ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const TOTAL = ESTUDIOS.reduce((s, e) => s + e.costo, 0);
export const DURACION = ESTUDIOS.reduce((s, e) => s + e.min, 0);
