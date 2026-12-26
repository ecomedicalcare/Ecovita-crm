import type { Paso } from './tipos.js';

/** Módulos clínicos y salud ocupacional. */
export const CLINICO = {
  consultorio: [
    ['tablist:Bandeja del consultorio', 'Tu bandeja', 'Tus pacientes por atender, los que están en consulta, los que debes seguir y los ya finalizados.'],
    ['input:Buscar en la bandeja', 'Buscar', 'Encuentra a un paciente de tu bandeja.'],
    ['button:Día de la bandeja', 'El día', 'Cambia la fecha para ver otro día.'],
    ['section:Por atender', 'Por atender', 'Los pacientes de ese día. Desde aquí empiezas la consulta.'],
  ],
  pacientes: [
    ['button:Nuevo paciente', 'Nuevo paciente', 'Registra a alguien con los datos básicos en un momento.'],
    ['a:Registrar con formulario completo', 'Formulario completo', 'Usa este cuando tengas todos los datos a mano.'],
    ['input:Buscar pacientes', 'Buscar', 'Búscalo primero aquí, para no registrarlo dos veces.'],
    ['section:Filtros', 'Filtros', 'Separa los nuevos, los incompletos o los que tienen saldo, entre otros.'],
    ['section:Pacientes', 'La lista', 'Toca un nombre para abrir su expediente. A la derecha de cada uno están sus acciones.'],
    ['button:Exportar CSV', 'Exportar', 'Descarga la lista para abrirla en una hoja de cálculo.'],
  ],
  medicos: [
    ['button:Nuevo médico', 'Nuevo médico', 'Agrega a un médico del centro.'],
    ['button:Editar perfil', 'Tu perfil de médico', 'Tus datos profesionales, los que salen en los documentos.'],
    ['section:Números del médico', 'Tus números', 'Tus cifras, de un vistazo.'],
    ['tablist:Secciones del médico', 'Las secciones', 'Tu día, tus pacientes y consultas, tu horario, y tu foto, firma y sello.'],
    ['tablist:Vistas del directorio', 'El directorio', 'Los médicos del centro, separados por su estado.'],
    ['search:Buscar médicos', 'Buscar', 'Encuentra a un médico.'],
  ],
  mis_honorarios: [
    ['tablist:Secciones de Mis honorarios', 'Las secciones', 'Lo que va de este mes, tus liquidaciones y tus constancias.'],
    ['main', 'Lo tuyo', 'Aquí solo aparece lo que te corresponde a ti.'],
  ],
  historia_clinica: [
    ['button:Atender paciente', 'Atender', 'Empieza la consulta de un paciente.'],
    ['button:Nueva historia', 'Nueva historia', 'Abre el expediente de un paciente que todavía no lo tiene.'],
    ['tablist:Expedientes', 'Los expedientes', 'Sepáralos: los tuyos, los borradores, los que tienen un control pendiente o los que tienen alergias.'],
    ['section:Pulso clínico', 'El pulso', 'Las consultas por día, tuyas y del centro.'],
    ['input:Buscar expedientes', 'Buscar', 'Encuentra el expediente de un paciente.'],
    ['section:Lista de expedientes', 'La lista', 'Toca un paciente para abrir su expediente, o empieza una consulta nueva desde su fila.'],
  ],
  evaluacion_medica: [
    ['button:Nueva evaluación', 'Nueva evaluación', 'Empieza una evaluación médica u ocupacional.'],
    ['tablist:Estado de la evaluación', 'El estado', 'Separa las solicitadas, los borradores, las finalizadas y las que están por vencer.'],
    ['section:De un vistazo', 'De un vistazo', 'Lo que falta por firmar y lo que está por vencer.'],
    ['input:Buscar evaluación', 'Buscar', 'Encuentra la evaluación de un paciente.'],
    ['section:Lista de evaluaciones', 'La lista', 'Cada evaluación con su paciente y su estado. Toca una para abrirla.'],
  ],
  notas_evolucion: [
    ['button:Nueva nota', 'Nueva nota', 'Escribe el seguimiento de un paciente.'],
    ['tablist:Estado de la nota', 'El estado', 'Separa los borradores, las firmadas y las anuladas.'],
    ['section:De un vistazo', 'De un vistazo', 'Las notas de hoy y del mes, y los borradores por firmar.'],
    ['input:Buscar notas', 'Buscar', 'Encuentra una nota.'],
    ['section:Lista de notas', 'La lista', 'Todas las notas. Toca una para leerla o seguirla.'],
  ],
  pacs: [
    ['button:Nuevo estudio', 'Nuevo estudio', 'Registra un estudio de imagen y sube sus imágenes.'],
    ['tablist:Estado del estudio', 'El estado', 'Sigue cada estudio desde que se solicita hasta que se entrega.'],
    ['section:De un vistazo', 'De un vistazo', 'Lo que está pendiente ahora.'],
    ['input:Buscar por paciente', 'Buscar', 'Escribe el paciente, la cédula, el número o el tipo de estudio.'],
    ['search:Filtros de estudios', 'Filtros', 'Toca ECO, RX, TAC o RMN para ver un solo tipo de estudio.'],
    ['radiogroup:Agrupar la lista', 'Agrupar', 'Mira la lista por paciente o por estudio. Toca un estudio para ver sus imágenes y su informe.'],
  ],
  empresas: [
    ['button:Nueva empresa', 'Nueva empresa', 'Registra una empresa de salud ocupacional.'],
    ['tablist:Estado de las empresas', 'El estado', 'Separa las activas de las inactivas.'],
    ['section:De un vistazo', 'De un vistazo', 'Sus cifras, y cuáles no tienen correo para recibir su reporte.'],
    ['input:Buscar', 'Buscar', 'Encuentra una empresa.'],
    ['a:Reporte de salud', 'Reporte de salud', 'Desde aquí pasas al reporte de salud de las empresas.'],
  ],
  reporte_salud: [
    ['search:Filtros del reporte', 'Filtros', 'Elige la empresa y el período del reporte.'],
    ['radiogroup:Modo del reporte', 'Para quién es', 'Interno es para el centro. El otro es el que se entrega a la empresa.'],
    ['button:Emitir reporte', 'Emitir', 'Deja listo el reporte oficial.'],
    ['button:Descargar PDF', 'Descargar', 'Guarda el reporte en PDF.'],
  ],
} satisfies Record<string, readonly Paso[]>;
