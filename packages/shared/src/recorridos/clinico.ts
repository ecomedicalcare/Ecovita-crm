import type { Paso } from './tipos.js';

/** Módulos clínicos y salud ocupacional. */
export const CLINICO = {
  consultorio: [
    ['tablist:Bandeja del consultorio', 'Tu bandeja', 'Aquí se separan tus pacientes: los que te esperan, los que están en consulta, los que debes seguir y los que ya terminaste.'],
    ['input:Buscar en la bandeja', 'Buscar', 'Escribe un nombre y te llevo a ese paciente de tu bandeja.'],
    ['button:Día de la bandeja', 'El día', 'Si necesitas ver otro día, cambia la fecha aquí.'],
    ['section:Por atender', 'Por atender', 'Estos son los pacientes de ese día. Desde aquí empiezas cada consulta.'],
  ],
  pacientes: [
    ['button:Nuevo paciente', 'Nuevo paciente', 'Registra a alguien en un momento, solo con los datos básicos.'],
    ['a:Registrar con formulario completo', 'Formulario completo', 'Elige este cuando tengas todos los datos a mano.'],
    ['input:Buscar pacientes', 'Buscar', 'Antes de registrar a alguien, búscalo aquí. Así no queda dos veces.'],
    ['section:Filtros', 'Filtros', 'Separa los nuevos, los incompletos o los que tienen saldo, entre otros.'],
    ['section:Pacientes', 'La lista', 'Toca un nombre y se abre su expediente. A la derecha tienes lo que puedes hacer con cada uno.'],
    ['button:Exportar CSV', 'Exportar', 'Descarga la lista para abrirla en una hoja de cálculo.'],
  ],
  medicos: [
    ['button:Nuevo médico', 'Nuevo médico', 'Desde aquí sumas a un médico al equipo del centro.'],
    ['button:Editar perfil', 'Tu perfil de médico', 'Aquí cuidas tus datos profesionales, los que salen en cada documento que firmas.'],
    ['section:Números del médico', 'Tus números', 'Aquí ves cómo va tu trabajo, de un vistazo.'],
    ['tablist:Secciones del médico', 'Las secciones', 'Muévete entre tu día, tus pacientes, tu horario, y tu foto, firma y sello.'],
    ['tablist:Vistas del directorio', 'El directorio', 'Aquí están los médicos del centro, separados por su estado.'],
    ['search:Buscar médicos', 'Buscar', 'Escribe un nombre y encuentra a ese médico enseguida.'],
  ],
  mis_honorarios: [
    ['tablist:Secciones de Mis honorarios', 'Las secciones', 'Aquí pasas de lo que llevas este mes a tus liquidaciones y tus constancias.'],
    ['main', 'Lo tuyo', 'Aquí solo aparece lo que te corresponde a ti.'],
  ],
  historia_clinica: [
    ['button:Atender paciente', 'Atender', 'Cuando tu paciente esté listo, empieza su consulta desde aquí.'],
    ['button:Nueva historia', 'Nueva historia', 'Abre el expediente de un paciente que todavía no lo tiene.'],
    ['tablist:Expedientes', 'Los expedientes', 'Mira solo los que necesitas: los tuyos, los borradores, los que tienen un control pendiente o los que tienen alergias.'],
    ['section:Pulso clínico', 'El pulso', 'Así van las consultas de cada día, las tuyas y las del centro.'],
    ['input:Buscar expedientes', 'Buscar', 'Escribe un nombre y te llevo a su expediente.'],
    ['section:Lista de expedientes', 'La lista', 'Toca un paciente para abrir su expediente, o empieza una consulta nueva desde su fila.'],
  ],
  evaluacion_medica: [
    ['button:Nueva evaluación', 'Nueva evaluación', 'Desde aquí empiezas una evaluación médica u ocupacional.'],
    ['tablist:Estado de la evaluación', 'El estado', 'Separa las solicitadas, los borradores, las finalizadas y las que están por vencer.'],
    ['section:De un vistazo', 'De un vistazo', 'Aquí ves lo que espera tu firma y lo que está por vencer.'],
    ['input:Buscar evaluación', 'Buscar', 'Escribe el nombre del paciente y aparece su evaluación.'],
    ['section:Lista de evaluaciones', 'La lista', 'Cada evaluación, con su paciente y su estado. Toca una para abrirla.'],
  ],
  notas_evolucion: [
    ['button:Nueva nota', 'Nueva nota', 'Desde aquí escribes el seguimiento de un paciente.'],
    ['tablist:Estado de la nota', 'El estado', 'Separa los borradores, las firmadas y las anuladas.'],
    ['section:De un vistazo', 'De un vistazo', 'Aquí ves las notas de hoy y del mes, y los borradores que esperan tu firma.'],
    ['input:Buscar notas', 'Buscar', 'Escribe lo que recuerdes y encuentra la nota.'],
    ['section:Lista de notas', 'La lista', 'Aquí están todas. Toca una para leerla o para continuarla.'],
  ],
  pacs: [
    ['button:Nuevo estudio', 'Nuevo estudio', 'Registra un estudio de imagen y sube sus imágenes.'],
    ['tablist:Estado del estudio', 'El estado', 'Sigue cada estudio desde que se solicita hasta que se entrega.'],
    ['section:De un vistazo', 'De un vistazo', 'Esto es lo que está pendiente en este momento.'],
    ['input:Buscar por paciente', 'Buscar', 'Escribe el paciente, la cédula, el número o el tipo de estudio.'],
    ['search:Filtros de estudios', 'Filtros', 'Toca ECO, RX, TAC o RMN para ver un solo tipo de estudio.'],
    ['radiogroup:Agrupar la lista', 'Agrupar', 'Mira la lista por paciente o por estudio. Toca un estudio para ver sus imágenes y su informe.'],
  ],
  empresas: [
    ['button:Nueva empresa', 'Nueva empresa', 'Desde aquí registras una empresa a la que le darás salud ocupacional.'],
    ['tablist:Estado de las empresas', 'El estado', 'Separa las activas de las inactivas.'],
    ['section:De un vistazo', 'De un vistazo', 'Aquí ves sus cifras, y cuáles todavía no tienen un correo para recibir su reporte.'],
    ['input:Buscar', 'Buscar', 'Escribe el nombre y encuentra la empresa enseguida.'],
    ['a:Reporte de salud', 'Reporte de salud', 'Desde aquí pasas al reporte de salud de cada empresa.'],
  ],
  reporte_salud: [
    ['search:Filtros del reporte', 'Filtros', 'Elige la empresa y el período del reporte.'],
    ['radiogroup:Modo del reporte', 'Para quién es', 'Elige si es para uso del centro o si es el que le entregas a la empresa.'],
    ['button:Emitir reporte', 'Emitir', 'Cuando todo esté bien, aquí dejas listo el reporte oficial.'],
    ['button:Descargar PDF', 'Descargar', 'Guarda el reporte en PDF.'],
  ],
} satisfies Record<string, readonly Paso[]>;
