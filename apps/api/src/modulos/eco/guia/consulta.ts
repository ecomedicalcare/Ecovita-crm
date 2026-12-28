import type { Tema } from '../motor';

const con = { modulo: 'consultorio', permiso: 'puede_ver_consultorio' } as const;
const his = { modulo: 'historia_clinica', permiso: 'puede_ver_historia_clinica' } as const;
const not = { modulo: 'notas_evolucion', permiso: 'puede_ver_evaluaciones' } as const;
const CON = { tipo: 'ir', ruta: '/consultorio', txt: 'Abrir Consultorio' } as const;
const HIS = { tipo: 'ir', ruta: '/historia-clinica', txt: 'Abrir Historia clínica' } as const;
const NOT = { tipo: 'ir', ruta: '/notas-evolucion', txt: 'Abrir Notas de evolución' } as const;
const EDITA_HC = ['puede_crear_historia_clinica', 'puede_editar_historia_clinica'] as const;

/** eco-4 · Guía de la consulta: Consultorio, Historia clínica y Notas de evolución. */
export const CONSULTA: Tema[] = [
  { ...con, id: 'consultorio.atender', titulo: 'Atender a un paciente', permiso: 'puede_atender_consultorio',
    frases: ['atender a un paciente', 'empezar la consulta', 'pasar consulta', 'atender al siguiente paciente', 'iniciar una consulta medica', 'llamar al siguiente de la sala', 'atender en el consultorio', 'hacer una consulta', 'hacer una consulta medica'],
    texto: 'Todo está en el Consultorio, en una sola página.',
    pasos: ['En **Por atender** pulsa **Atender siguiente**, o **Atender** en la fila del paciente que quieras.', 'Llena el motivo, los signos vitales, el examen, el diagnóstico y el plan. Se guarda solo mientras escribes.', 'Pulsa **Finalizar consulta**. La cita se completa y te ofrece al siguiente.'],
    acciones: [CON], relacionadas: ['consultorio.finalizar', 'consultorio.documentos', 'consultorio.borrador'] },
  { ...con, id: 'consultorio.finalizar', titulo: 'Finalizar una consulta', permiso: 'puede_atender_consultorio',
    frases: ['finalizar la consulta', 'terminar la consulta', 'no me deja finalizar la consulta', 'cerrar la consulta de un paciente', 'que falta para finalizar la consulta'],
    texto: 'Pulsa **Finalizar consulta** o Ctrl + Enter. Si falta algo, te marca qué es. Si la cita necesita su factura, la consulta queda finalizada y la cita sigue abierta hasta que se facture.\nYa finalizada no se cambia: se le agrega una adenda.',
    acciones: [CON], relacionadas: ['historia.adenda', 'consultorio.atender'] },
  { ...con, id: 'consultorio.borrador', titulo: 'Seguir una consulta sin terminar', permiso: 'puede_atender_consultorio',
    frases: ['seguir una consulta sin terminar', 'continuar una consulta', 'se me quedo una consulta a medias', 'consultas en borrador', 'descartar una consulta'],
    texto: 'Las que dejaste a medias están en la pestaña **En consulta**. Ábrela y sigue donde ibas. Si ya no va, dentro de ella usa **Descartar consulta**.',
    acciones: [CON], relacionadas: ['consultorio.finalizar'] },
  { ...con, id: 'consultorio.documentos', titulo: 'Dar receta, orden o licencia en la consulta', permiso: 'puede_atender_consultorio',
    frases: ['dar una licencia medica', 'licencia medica', 'constancia de asistencia', 'recetar dentro de la consulta', 'dar reposo a un paciente', 'referir a un paciente desde la consulta', 'emitir documentos en la consulta'],
    texto: 'Sin salir de la consulta, en **Documentos de esta consulta** eliges receta, orden, referimiento, certificado, licencia médica o constancia de asistencia. Ya trae al paciente, al médico y el diagnóstico.\nLo que emites queda abajo, en **Documentos emitidos**, para verlo o imprimirlo.',
    acciones: [CON], relacionadas: ['recetas.crear', 'certificados.crear'] },
  { ...con, id: 'consultorio.seguimiento', titulo: 'Pacientes que deben volver',
    frases: ['pacientes que deben volver', 'controles vencidos', 'seguimiento de mis pacientes', 'proximo control de un paciente', 'pacientes que no volvieron a su control'],
    texto: 'La pestaña **Seguimiento** del Consultorio trae los controles vencidos y los de los próximos 14 días de quienes no han vuelto. Desde cada fila puedes llamar al paciente o agendar su control.',
    acciones: [CON], relacionadas: ['consultorio.atender', 'agenda.crear'] },
  { ...con, id: 'consultorio.vacio', titulo: 'No veo pacientes en el Consultorio',
    frases: ['no veo mis pacientes en el consultorio', 'el consultorio esta vacio', 'mi usuario no esta unido a un medico', 'no me salen pacientes por atender'],
    texto: 'El Consultorio enseña solo los pacientes del médico que entró. Si sale vacío, revisa dos cosas: el día elegido arriba, y que tu usuario esté unido a tu ficha de médico. Eso lo hace un administrador en **Médicos**.',
    acciones: [CON], relacionadas: ['medicos.usuario'] },

  { ...his, id: 'historia.crear', titulo: 'Abrir el expediente clínico de un paciente', permiso: 'puede_crear_historia_clinica',
    frases: ['nueva historia clinica', 'abrir un expediente clinico nuevo', 'hacer la historia de un paciente', 'empezar el expediente clinico de un paciente'],
    texto: 'Cada paciente tiene una sola historia; dentro van todas sus consultas.',
    pasos: ['En Historia clínica pulsa **Nueva historia**.', 'Busca al paciente. Si ya tiene expediente, te lo abre.', 'Completa los datos básicos y empieza la consulta.'],
    acciones: [HIS], relacionadas: ['historia.consulta', 'historia.buscar'] },
  { ...his, id: 'historia.buscar', titulo: 'Ver la historia de un paciente',
    frases: ['ver la historia clinica de un paciente', 'buscar un expediente clinico', 'consultas anteriores de un paciente', 'que le dieron la vez pasada', 'historial medico de un paciente', 'que medicamentos toma un paciente', 'diagnosticos de un paciente', 'historia clinica de un paciente', 'antecedentes de un paciente'],
    texto: 'En Historia clínica busca por nombre, cédula, expediente o diagnóstico y toca al paciente. En su expediente tienes el resumen, las consultas, los antecedentes, las alergias, la medicación, las vacunas y los documentos.',
    acciones: [HIS], relacionadas: ['historia.pdf', 'historia.alergia'] },
  { ...his, id: 'historia.consulta', titulo: 'Registrar una consulta en la historia', permiso: EDITA_HC,
    frases: ['nueva consulta en la historia', 'agregar una consulta al expediente', 'registrar una consulta medica', 'anotar una consulta', 'poner el diagnostico', 'hacer un diagnostico', 'anotar los signos vitales', 'anotar la presion y el peso', 'escribir el examen fisico'],
    texto: 'Abre el expediente del paciente y pulsa **Nueva consulta**, o usa **Atender paciente** si tiene cita hoy. Si la dejas a medias, queda en borrador y la sigues después.',
    acciones: [HIS], relacionadas: ['consultorio.atender', 'historia.adenda'] },
  { ...his, id: 'historia.alergia', titulo: 'Anotar una alergia', permiso: EDITA_HC,
    frases: ['anotar una alergia', 'registrar alergias', 'el paciente es alergico', 'paciente sin alergias', 'niega alergias'],
    texto: 'En el expediente, pestaña **Alergias**, pulsa **Agregar alergia** y pon a qué y qué tan fuerte. Si no tiene, usa **Niega alergias**. La alerta sale a la vista al atenderlo y antes de recetarle.',
    acciones: [HIS], relacionadas: ['historia.vacuna', 'historia.buscar'] },
  { ...his, id: 'historia.vacuna', titulo: 'Registrar una vacuna', permiso: EDITA_HC,
    frases: ['registrar una vacuna', 'anotar vacunas', 'vacunas de un paciente', 'refuerzo de una vacuna', 'tarjeta de vacunacion'],
    texto: 'En el expediente, pestaña **Vacunas**, pulsa **Agregar vacuna**. Si le toca refuerzo, te avisa cuando esté cerca o vencido.',
    acciones: [HIS], relacionadas: ['historia.alergia'] },
  { ...his, id: 'historia.adenda', titulo: 'Corregir una consulta finalizada', permiso: EDITA_HC,
    frases: ['corregir una consulta finalizada', 'agregar una adenda a la consulta', 'me equivoque en una consulta', 'reabrir una consulta', 'modificar una consulta ya cerrada'],
    texto: 'Una consulta finalizada no se borra ni se cambia: ábrela en el expediente y usa **Agregar adenda** con la corrección, que queda con tu nombre y la hora. Solo el superadministrador puede reabrirla.',
    acciones: [HIS], relacionadas: ['consultorio.finalizar'] },
  { ...his, id: 'historia.pdf', titulo: 'Imprimir el expediente',
    frases: ['imprimir la historia clinica', 'expediente en pdf', 'sacar copia del expediente', 'imprimir una consulta medica'],
    texto: 'Abre el expediente y pulsa **PDF del expediente**. Si solo necesitas una consulta, ábrela en la pestaña **Consultas** y saca su PDF.',
    acciones: [HIS], relacionadas: ['historia.buscar'] },

  { ...not, id: 'notas.crear', titulo: 'Escribir una nota de evolución', permiso: 'puede_crear_evaluaciones',
    frases: ['nota de evolucion', 'escribir una nota de evolucion', 'nueva nota soap', 'nota de seguimiento de un paciente', 'hacer una nota soap'],
    texto: 'La nota sigue el formato SOAP: lo que cuenta el paciente, lo que encuentras, tu análisis y el plan.',
    pasos: ['Pulsa **Nueva nota** y elige al paciente.', 'Escribe cada parte. Con **De la nota anterior** copias la última y cambias lo nuevo.', 'Al terminar pulsa **Firmar la nota**. Si te falta algo, déjala en borrador.'],
    acciones: [NOT], relacionadas: ['notas.corregir', 'historia.consulta'] },
  { ...not, id: 'notas.corregir', titulo: 'Corregir una nota firmada', permiso: 'puede_crear_evaluaciones',
    frases: ['corregir una nota de evolucion', 'cambiar una nota firmada', 'adenda a una nota', 'anular una nota de evolucion', 'me equivoque en una nota de evolucion'],
    texto: 'Una nota firmada no se edita: ábrela y pulsa **Agregar adenda**. Si toda la nota está mal, quien tiene permiso puede anularla con su motivo.',
    acciones: [NOT], relacionadas: ['notas.crear'] },
];
