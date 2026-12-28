import type { Paso } from './tipos.js';

/** Lo de todos los días: el sistema, el panel, la Agenda y las Tareas. */
export const DIARIO = {
  general: [
    ['nav:Navegación principal', 'El menú', 'Aquí están todos tus módulos, por grupos. Solo ves los que tu usuario puede usar.'],
    ['nav:Navegación inferior', 'La barra de abajo', 'En el celular, tus accesos del día están aquí. En Apps salen todos los módulos.'],
    ['#headerSearchInput|button:Buscar módulo o acción', 'El buscador', 'Lo más rápido para llegar a algo: escribe el nombre del módulo o de lo que quieres hacer. En la computadora se abre con Ctrl + K.'],
    ['button:Crear', 'Crear', 'Desde cualquier pantalla puedes empezar algo nuevo, sin buscar primero el módulo.'],
    ['button:Preguntarle a Eco', 'Eco', 'Y aquí estoy yo, siempre. Tócame cuando quieras preguntarme algo o ver otro recorrido.'],
    ['button:Ver notificaciones', 'Notificaciones', 'Cuando algo necesite tu atención, te avisaré aquí.'],
    ['button:Personalizar la apariencia', 'Personalizar', 'Cambia los colores, el espacio y el ancho a tu gusto. Se recuerda en este navegador.'],
    ['button:Tu cuenta', 'Tu cuenta', 'Aquí tienes tu perfil, tu contraseña, la ayuda y la salida.'],
  ],
  dashboard: [
    ['button:Modo privado', 'Modo privado', 'Oculta los montos y los nombres cuando hay alguien mirando tu pantalla.'],
    ['tablist:Período del panel', 'El período', 'Elige si las cifras son de hoy, de los últimos días, del mes o del año.'],
    ['tablist:Ver el panel como', 'Tu panel', 'Cada función tiene el suyo: consulta, finanzas, recepción o enfermería.'],
    ['section:Lo urgente', 'Lo urgente', 'Lo que necesita atención ahora. Toca uno y te lleva a resolverlo.'],
    ['section:Pulso del período', 'El pulso', 'Estas son las cifras del período. Toca una y verás de dónde sale.'],
    ['section:Explorar', 'Explorar', 'Si quieres ir más a fondo, aquí tienes más gráficas de cada área.'],
  ],
  agenda: [
    ['button:Nueva cita', 'Nueva cita', 'Desde aquí registras una cita. También puedes tocar un espacio libre del calendario.'],
    ['tablist:Vista del calendario', 'Las vistas', 'Mira la agenda por día, semana, mes o año, en lista, por médico o como sala de espera.'],
    ['input:Buscar citas', 'Buscar una cita', 'Encuentra cualquier cita con el nombre, el teléfono o la cédula del paciente.'],
    ['button:Filtros', 'Filtros', 'Deja en pantalla solo las citas que te interesan.'],
    ['region:Calendario de citas', 'El calendario', 'Toca una cita para ver su detalle, confirmarla o cobrarla. Arrástrala para cambiarle el día o la hora.'],
    ['button:Lista de espera', 'Lista de espera', 'Quienes esperan un espacio. Cuando se libere uno, los encuentras aquí.'],
    ['button:Avisos y recordatorios', 'Recordatorios', 'Desde aquí le recuerdas a cada paciente su cita, para que nadie la olvide.'],
    ['button:Cierre de caja', 'Cierre de caja', 'Al terminar el día, cuadra aquí lo que cobraste.'],
  ],
  tareas: [
    ['button:Nueva tarea', 'Nueva tarea', 'Anota algo pendiente, para ti o para otra persona.'],
    ['section:Resumen', 'Cómo vas', 'Tu avance de un vistazo: lo vencido, lo de hoy, lo que no tiene hora y lo que ya hiciste.'],
    ['radiogroup:Qué tareas ver', 'De quién son', 'Cambia entre las tuyas, las que delegaste y las del equipo.'],
    ['region:Calendario de tareas', 'El calendario', 'Mira tus tareas por día, por semana, por mes o por año.'],
    ['tablist:Filtro de la bandeja', 'La bandeja', 'Tus tareas en orden: vencidas, de hoy, sin hora y hechas. Cuando termines una, marca su casilla.'],
  ],
  apps: [
    ['input:Buscar aplicación', 'Buscar', 'Escribe el nombre del módulo que buscas y ábrelo sin dar vueltas.'],
    ['section:Cifras del día', 'Las cifras', 'Aquí tienes lo principal del día y del mes, de un vistazo.'],
    ['section:Recientes', 'Recientes', 'Aquí vuelves a lo que abriste hace poco, sin buscarlo.'],
    ['section:Operaciones', 'Todos los módulos', 'Cada ícono abre su módulo. El número dice cuánto hay pendiente.'],
  ],
} satisfies Record<string, readonly Paso[]>;
