import type { Paso } from './tipos.js';

/** eco-17 (Carlos, 28-dic-2026: «hay más módulos o acciones que no están en recorridos») · Las pantallas donde se hace algo, y las que faltaban. */
export const ACCIONES = {
  estudio_nuevo: [
    ['section:1 Paciente', 'El paciente', 'Empieza por aquí: escribe su nombre o su cédula y tócalo. Si es la primera vez que viene, regístralo con Paciente nuevo.'],
    ['section:2 Estudio', 'El estudio', 'Elige si es ecografía, radiografía, tomografía o resonancia, y luego el tipo de estudio y quién lo interpreta.'],
    ['section:3 Prioridad', 'Prioridad y notas', 'Marca si es urgente y escribe por qué se pide. Eso le sirve a quien hace el informe.'],
    ['region:Acciones del nuevo estudio', 'Crear el estudio', 'Cuando lo creas, se abre para subir las imágenes. Desde ahí, con Informe médico, escribes y firmas el informe.'],
  ],
  paciente_nuevo: [
    ['h2:Identidad', 'Quién es', 'Su nombre, su sexo y su fecha de nacimiento. Es lo mínimo para reconocerlo después.'],
    ['h2:Documento', 'Su documento', 'Escribe la cédula o el pasaporte, o toca Leer documento y la cámara llena los datos por ti.'],
    ['h2:Contacto', 'Cómo encontrarlo', 'Con su teléfono y su correo le llegan los recordatorios y los resultados.'],
    ['h2:Datos clínicos generales', 'Lo clínico', 'El tipo de sangre y el seguro. Si no los sabes, puedes dejarlos para luego.'],
    ['h2:Notas', 'Notas', 'Aquí dejas lo que el equipo debe saber de este paciente.'],
  ],
  factura_nueva: [
    ['section:Cliente', 'El cliente', 'Busca al paciente o a la empresa. Si no pide factura a su nombre, déjalo en consumidor final.'],
    ['section:Datos del documento', 'Los datos', 'La fecha, el comprobante y la sucursal ya vienen puestos. Cámbialos solo si hace falta.'],
    ['section:Servicios y productos', 'Lo que se cobra', 'Agrega cada servicio. El precio sale del catálogo, y en cada línea puedes poner un descuento.'],
    ['section:Vista previa', 'Cómo queda', 'Así se verá la factura antes de emitirla.'],
    ['button:Emitir factura', 'Emitir', 'Al emitirla toma su número fiscal. Si todavía no estás seguro, guárdala como borrador.'],
  ],
  caja: [
    ['section:Abrir turno', 'Abrir tu turno', 'Cuenta el efectivo con el que empiezas, escríbelo y abre la caja. Sin turno abierto no se cobra.'],
    ['section:Cobros del turno', 'Tu turno', 'Aquí ves lo que has cobrado. Al terminar, cuenta el dinero y ciérralo.'],
    ['section:Turnos cerrados', 'Los turnos cerrados', 'Aquí quedan los cierres anteriores, con su diferencia si la hubo.'],
  ],
  pos: [
    ['input:Buscar en el catálogo', 'Buscar', 'Escribe el servicio o el producto y tócalo para agregarlo a la venta.'],
    ['section:Catálogo', 'El catálogo', 'Aquí están los servicios y los productos, listos para tocar.'],
    ['button:Cliente:', 'El cliente', 'Si quiere la factura a su nombre, elígelo aquí.'],
    ['radiogroup:Tipo de venta', 'Cómo paga', 'Contado si paga ahora, o crédito si paga después.'],
    ['button:Cobrar', 'Cobrar', 'Revisa el total y cobra. Al terminar sale el ticket.'],
  ],
  item_nuevo: [
    ['radiogroup:Tipo de ítem', 'Qué es', 'Elige servicio si es una consulta o un estudio, o producto si es algo que se vende.'],
    ['h2:Datos generales', 'Su nombre', 'Escríbelo como quieres que salga en la factura.'],
    ['h2:Clasificación', 'Su categoría', 'Así aparece en su grupo y es más fácil encontrarlo.'],
    ['h2:Precio y agenda', 'El precio', 'Pon el precio, si lleva impuesto y cuántos minutos ocupa en la agenda.'],
    ['h2:Reserva en línea', 'Reserva en línea', 'Actívala si los pacientes pueden pedirlo desde internet.'],
  ],
  precios_masivos: [
    ['button:Exportar', 'Llévatelo a Excel', 'Descarga el catálogo, cambia los precios en tu computadora y guárdalo.'],
    ['button:Importar cambios', 'Tráelo de vuelta', 'Sube el archivo y revisa los cambios antes de aplicarlos.'],
    ['search:Buscar y filtrar', 'Filtrar', 'También puedes escoger una categoría y trabajar solo con ella.'],
    ['section:Ítems para editar', 'Cambiar aquí mismo', 'Edita los precios en la lista, uno tras otro, sin abrir cada ítem.'],
  ],
  plantillas_informe: [
    ['button:Nueva plantilla', 'Nueva plantilla', 'Escribe una vez el texto de un informe normal y úsalo todos los días.'],
    ['tablist:Modalidad', 'La modalidad', 'Separa las de ecografía, radiografía, tomografía y resonancia.'],
    ['input:Buscar plantillas', 'Buscar', 'Escribe el estudio y encuentra su plantilla.'],
    ['a:Frases rápidas', 'Frases rápidas', 'Guarda aquí las frases que repites, para ponerlas con un toque.'],
    ['h2:Cobertura del catálogo', 'Lo que falta', 'Te dice qué estudios todavía no tienen plantilla.'],
  ],
  conversaciones: [
    ['radiogroup:Qué conversaciones ver', 'Cuáles ver', 'En Por contestar están los pacientes que piden hablar con una persona.'],
    ['input:Buscar por nombre', 'Buscar', 'Escribe el nombre o el teléfono y encuentra la conversación.'],
    ['region:Lista de conversaciones', 'Las conversaciones', 'Toca una para leerla y contestar. Cuando termines, se la devuelves a la recepcionista.'],
  ],
  basedatos: [
    ['section:Conexión', 'La conexión', 'Aquí compruebas que la base de datos está respondiendo.'],
    ['section:Respaldos', 'Los respaldos', 'Una copia protegida de todo, cada madrugada. La primera vez, crea la clave y guárdala en un lugar seguro.'],
    ['section:Esquema', 'El esquema', 'Esto es para el soporte técnico: revisa que las tablas estén al día.'],
  ],
} satisfies Record<string, readonly Paso[]>;

/** Las páginas del Centro de configuración. */
export const AJUSTES = {
  cfg_empresa: [
    ['tablist:Secciones de Mi empresa', 'Las secciones', 'Tus datos, tu logo, tu firma y sello, tus horarios y tus metas.'],
    ['h3:Identidad de la clínica', 'La identidad', 'El nombre y el RNC. Así salen en las facturas y en los documentos.'],
    ['h3:Contacto y comunicaciones', 'El contacto', 'Los teléfonos y el correo que ven tus pacientes.'],
    ['h3:Redes sociales', 'Las redes', 'Los enlaces que se muestran en tus documentos.'],
  ],
  cfg_documentos: [
    ['tablist:Secciones de Documentos clínicos', 'Las secciones', 'Cada documento tiene la suya: historia clínica, notas, indicaciones, certificados, evaluaciones y legales.'],
    ['h3:Número de expediente', 'El número', 'Decide cómo se numera cada expediente nuevo.'],
    ['h3:Consulta médica', 'La consulta', 'Ajusta cómo se comporta la consulta mientras el médico escribe.'],
    ['h3:PDF del expediente', 'El impreso', 'Lo que sale en el PDF del expediente y de cada consulta.'],
  ],
  cfg_servicios: [
    ['radiogroup:Secciones de Servicios', 'Las secciones', 'Aquí pasas de las imágenes a los médicos y sus especialidades.'],
    ['h3:Flujo de trabajo', 'El trabajo diario', 'Cómo se abre la lista de estudios y cuándo uno se considera atrasado.'],
    ['h3:Correo al paciente', 'Lo que recibe el paciente', 'El mensaje que le llega con su informe.'],
    ['h3:Firma y sello', 'Firma y sello', 'Qué se imprime al pie de cada informe.'],
    ['h3:Puente con los equipos', 'Los equipos', 'Desde aquí se conecta el ecógrafo, para que las imágenes lleguen solas.'],
  ],
  cfg_maestros: [
    ['tablist:Secciones de Maestros', 'Las secciones', 'Las reglas de los contactos, de los ítems y del inventario.'],
    ['h3:Comprobante por defecto', 'El comprobante', 'Con cuál se le factura a un cliente nuevo.'],
    ['h3:Condiciones por defecto', 'El crédito', 'Los días y el límite que se proponen al crear un contacto.'],
    ['h3:Reglas al guardar', 'Las reglas', 'Qué se revisa antes de guardar, para no tener datos repetidos o incompletos.'],
  ],
  cfg_seguridad: [
    ['tablist:Secciones de Seguridad', 'Las secciones', 'La seguridad, los permisos de cada rol y la bitácora, que dice quién hizo cada cambio.'],
    ['h3:Monitor de seguridad', 'El monitor', 'Quién está conectado y si alguien ha intentado entrar sin éxito.'],
    ['h3:Sesiones', 'Las sesiones', 'Cuánto tiempo puede quedar abierta una sesión sin que nadie la use.'],
    ['h3:Contraseñas', 'Las contraseñas', 'Qué tan fuertes deben ser y cada cuánto se cambian.'],
    ['h3:Verificación en dos pasos', 'Dos pasos', 'Pide un código del teléfono además de la contraseña. Protege mejor los datos de tus pacientes.'],
  ],
  cfg_finanzas: [
    ['tablist:Secciones de Finanzas', 'Las secciones', 'Los impuestos, los comprobantes, la facturación, las sucursales, la caja y la contabilidad.'],
    ['h3:Tipo de contribuyente', 'Tu tipo de contribuyente', 'Dile al sistema cómo declaras. De ahí sale lo que te toca con la DGII.'],
    ['h3:Cómo opera la clínica', 'Cómo trabajas', 'Contesta estas preguntas y se encienden solo las obligaciones que te aplican.'],
    ['h3:Obligaciones', 'Lo que te toca', 'Este es el resumen de lo que debes presentar.'],
  ],
  cfg_nomina: [
    ['tablist:Secciones de Nómina', 'Las secciones', 'Las reglas de ley, los conceptos, los cargos, el banco, los honorarios y el ponche.'],
    ['h2:Seguridad social', 'La seguridad social', 'Los porcentajes que se descuentan y los que paga la clínica.'],
    ['h2:Salario mínimo', 'El salario mínimo', 'Depende del tamaño de tu empresa. Revísalo cuando cambie la ley.'],
    ['h2:Escala anual del ISR', 'La escala del impuesto', 'Con ella se calcula lo que se le retiene a cada empleado.'],
  ],
  cfg_inteligencia: [
    ['radiogroup:Secciones de Inteligencia', 'Las secciones', 'Las claves de la IA y lo que hace falta para ajustarme a mí.'],
    ['h3:Proveedor del asistente', 'El proveedor', 'Elige con qué IA se redactan los informes. Es opcional, y se paga aparte.'],
    ['h3:Probar la conexión', 'La prueba', 'Comprueba que la clave funciona antes de usarla.'],
    ['h3:Dónde se usa', 'Dónde se usa', 'Aquí ves qué partes del sistema la aprovechan.'],
  ],
  cfg_hub: [
    ['h3:Viaje del paciente', 'El viaje del paciente', 'Todo lo que recibe, desde que saca su cita hasta que le das las gracias.'],
    ['h3:Canales de notificación', 'Los canales', 'Activa el correo, el WhatsApp o los mensajes de texto, y pruébalos.'],
    ['h3:Esquema de recordatorios', 'Los recordatorios', 'Decide cuántas horas antes se le recuerda la cita.'],
    ['h3:Estudio de correos', 'Los mensajes', 'Escribe a tu manera lo que dice cada aviso.'],
    ['h3:Panel de envíos', 'Lo enviado', 'Aquí compruebas lo que salió este mes.'],
  ],
} satisfies Record<string, readonly Paso[]>;
