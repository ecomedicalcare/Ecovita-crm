/**
 * Datos ficticios del boceto de la Papelera general (pap-0, docs/plan-papelera.md §3). Solo para /kit: la pantalla real
 * leerá de /api/papelera (pap-1). Las 16 pestañas van en el orden del menú; «Todo» junta las que el usuario puede ver.
 */
export interface PestanaPapelera { valor: string; etiqueta: string; corta?: string; icono: string; n: number; protegida: boolean }

export const PESTANAS_PAPELERA: PestanaPapelera[] = [
  { valor: 'agenda', etiqueta: 'Agenda', icono: 'calendar-days', n: 4, protegida: false },
  { valor: 'pacs', etiqueta: 'PACS', icono: 'scan-line', n: 2, protegida: true },
  { valor: 'evaluacion', etiqueta: 'Evaluación médica', corta: 'Evaluación', icono: 'clipboard-check', n: 1, protegida: true },
  { valor: 'consultorio', etiqueta: 'Consultorio', icono: 'stethoscope', n: 0, protegida: true },
  { valor: 'historia', etiqueta: 'Historia clínica', corta: 'Historia', icono: 'heart-pulse', n: 1, protegida: true },
  { valor: 'recetas', etiqueta: 'Recetas y órdenes', corta: 'Recetas', icono: 'pill', n: 1, protegida: true },
  { valor: 'medicolegal', etiqueta: 'Médico-legales', corta: 'Legales', icono: 'scale', n: 0, protegida: true },
  { valor: 'empresas', etiqueta: 'Empresas', icono: 'building-2', n: 1, protegida: false },
  { valor: 'certificados', etiqueta: 'Certificados', icono: 'award', n: 0, protegida: true },
  { valor: 'pacientes', etiqueta: 'Pacientes', icono: 'users', n: 2, protegida: false },
  { valor: 'notas', etiqueta: 'Notas de evolución', corta: 'Notas', icono: 'notebook-pen', n: 1, protegida: true },
  { valor: 'items', etiqueta: 'Ítems', icono: 'package', n: 1, protegida: false },
  { valor: 'inventario', etiqueta: 'Inventario', icono: 'warehouse', n: 0, protegida: false },
  { valor: 'seguros', etiqueta: 'Seguros', icono: 'shield-plus', n: 0, protegida: false },
  { valor: 'usuarios', etiqueta: 'Usuarios', icono: 'user-cog', n: 1, protegida: false },
  { valor: 'contactos', etiqueta: 'Contactos', icono: 'contact', n: 1, protegida: false },
];

/** Una fila de la papelera: lo mismo para todas las pestañas (registro único TIPOS_PAPELERA, plan §7). */
export interface FilaPapelera {
  id: number;
  pestana: string;
  tipo: string;
  titulo: string;
  codigo: string;
  paciente?: string;
  por: string;
  cuando: string;
  motivo?: string;
  /** Días que faltan para el borrado definitivo (o para archivarse, si es expediente clínico). */
  dias: number;
  /** Expediente clínico (P2): se restaura, pero nunca se destruye antes del plazo legal. */
  protegido?: boolean;
  /** Lo que vuelve con él al restaurar (cascada). */
  arrastra?: string;
  /** Choque con un registro activo: no se restaura a ciegas. */
  choque?: string;
  /** Lo borró el usuario de la sesión hace menos de 24 h: puede deshacerlo sin permisos de papelera (P3). */
  mio?: boolean;
}

export const FILAS_PAPELERA: FilaPapelera[] = [
  { id: 1, pestana: 'agenda', tipo: 'Cita', titulo: 'Sonografía abdominal · 8:30 a. m.', codigo: 'CIT-2027-00041', paciente: 'Paciente de prueba Uno',
    por: 'Recepción Ficticia', cuando: 'hace 2 horas', motivo: 'El paciente canceló por teléfono', dias: 30, arrastra: '2 estudios y su cobro pendiente', mio: true },
  { id: 2, pestana: 'agenda', tipo: 'Cita', titulo: 'Consulta general · 10:00 a. m.', codigo: 'CIT-2026-01877', paciente: 'Paciente de prueba Dos',
    por: 'Recepción Ficticia', cuando: 'hace 26 días', motivo: 'Duplicada', dias: 4 },
  { id: 3, pestana: 'agenda', tipo: 'Lista de espera', titulo: 'Mamografía, sin fecha', codigo: 'ESP-00012', paciente: 'Paciente de prueba Tres',
    por: 'Usuario Demo', cuando: 'hace 5 días', dias: 25 },
  { id: 4, pestana: 'agenda', tipo: 'Cita', titulo: 'Doppler venoso · 3:00 p. m.', codigo: 'CIT-2026-01790', paciente: 'Paciente de prueba Cuatro',
    por: 'Usuario Demo', cuando: 'hace 28 días', dias: 2 },
  { id: 5, pestana: 'pacs', tipo: 'Estudio', titulo: 'Sonografía de tiroides', codigo: 'EST-2026-00455', paciente: 'Paciente de prueba Uno',
    por: 'Técnico Ficticio', cuando: 'ayer', motivo: 'Se cargó al paciente equivocado', dias: 29, protegido: true, arrastra: '12 imágenes y el informe sin firmar' },
  { id: 6, pestana: 'pacs', tipo: 'Informe', titulo: 'Informe de sonografía pélvica', codigo: 'INF-2026-00390', paciente: 'Paciente de prueba Cinco',
    por: 'Dra. Ficticia', cuando: 'hace 9 días', dias: 21, protegido: true },
  { id: 7, pestana: 'evaluacion', tipo: 'Evaluación', titulo: 'Evaluación preempleo', codigo: 'EVA-2026-00211', paciente: 'Paciente de prueba Seis',
    por: 'Dr. Ficticio', cuando: 'hace 3 días', motivo: 'Se hizo dos veces', dias: 27, protegido: true },
  { id: 8, pestana: 'historia', tipo: 'Alergia', titulo: 'Penicilina', codigo: 'HC-00077', paciente: 'Paciente de prueba Dos',
    por: 'Dr. Ficticio', cuando: 'hace 12 días', motivo: 'Quitada del expediente', dias: 18, protegido: true },
  { id: 9, pestana: 'recetas', tipo: 'Receta', titulo: 'Receta · 3 medicamentos', codigo: 'REC-2026-00602', paciente: 'Paciente de prueba Tres',
    por: 'Dra. Ficticia', cuando: 'hace 6 días', dias: 24, protegido: true },
  { id: 10, pestana: 'empresas', tipo: 'Empresa', titulo: 'Empresa Ficticia, S. R. L.', codigo: 'RNC 000-00000-0',
    por: 'Usuario Demo', cuando: 'hace 15 días', motivo: 'Cerró el convenio', dias: 15, arrastra: '34 empleados vinculados' },
  { id: 11, pestana: 'pacientes', tipo: 'Paciente', titulo: 'Paciente de prueba Siete', codigo: 'PAC-2026-00310',
    por: 'Recepción Ficticia', cuando: 'hace 1 hora', motivo: 'Registrado dos veces', dias: 30, choque: 'Ya hay un paciente activo con la misma cédula', mio: true },
  { id: 12, pestana: 'pacientes', tipo: 'Paciente', titulo: 'Paciente de prueba Ocho', codigo: 'PAC-2026-00288',
    por: 'Usuario Demo', cuando: 'hace 24 días', dias: 6, arrastra: '1 cita y 1 historia clínica' },
  { id: 13, pestana: 'notas', tipo: 'Nota', titulo: 'Nota de control (SOAP)', codigo: 'NOT-2026-00140', paciente: 'Paciente de prueba Cuatro',
    por: 'Dr. Ficticio', cuando: 'hace 20 días', dias: 10, protegido: true },
  { id: 14, pestana: 'items', tipo: 'Ítem', titulo: 'Sonografía transvaginal', codigo: 'ITM-0093',
    por: 'Usuario Demo', cuando: 'hace 8 días', motivo: 'Precio viejo', dias: 22 },
  { id: 15, pestana: 'usuarios', tipo: 'Usuario', titulo: 'usuario.prueba', codigo: 'Recepción',
    por: 'Administrador Demo', cuando: 'hace 11 días', motivo: 'Ya no trabaja aquí', dias: 19 },
  { id: 16, pestana: 'contactos', tipo: 'Contacto', titulo: 'Proveedor Ficticio', codigo: 'PRV-0021',
    por: 'Usuario Demo', cuando: 'hace 29 días', dias: 1 },
];

export const USUARIOS_PAPELERA = [...new Set(FILAS_PAPELERA.map((f) => f.por))].sort();
