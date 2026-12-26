/**
 * sl-1 · Centro de ayuda (ayuda.php del CRM): descripción de cada módulo, preguntas frecuentes y novedades. Los atajos no
 * se copian aquí: salen del registro real de la web (marco/catalogo.ts, LETRAS_ATAJOS). Las preguntas se editarán desde
 * Configuraciones en sl-1b; mientras, viven aquí con su ícono y su módulo.
 */
export const DESCRIPCION_MODULO: Readonly<Record<string, string>> = {
  dashboard: 'Resumen del día: citas, pacientes, cobros y alertas según tu función.',
  agenda: 'Citas por día, semana o mes; crear, confirmar, cobrar y enviar recordatorios.',
  conversaciones: 'Lo que los pacientes escriben por WhatsApp e Instagram; la recepcionista contesta y tú sigues cuando haga falta.',
  tareas: 'Tus tareas, las que te asignan y las del equipo, con aviso en la Agenda.',
  pacientes: 'Ficha del paciente con su historial, documentos, estudios y carnet.',
  medicos: 'Médicos, especialidades, horarios, firma y sello.',
  historia_clinica: 'Consultas, antecedentes, diagnósticos CIE-10 y PDF del expediente.',
  certificados: 'Certificados con QR verificable, plantillas y envío por correo o WhatsApp.',
  recetas: 'Recetas con PDF, QR y envío al paciente.',
  ordenes: 'Órdenes de laboratorio e imágenes y referimientos.',
  vademecum: 'Catálogo de medicamentos para las recetas.',
  evaluacion_medica: 'Evaluaciones médicas y ocupacionales con su certificado de aptitud.',
  notas_evolucion: 'Notas SOAP de seguimiento, con firma y adendas.',
  documentos_legales: 'Consentimientos y documentos con firma en el pad o el kiosco.',
  empresas: 'Empresas y convenios de salud ocupacional.',
  reporte_salud: 'Reportes de salud por empresa, con tendencias y prioritarios.',
  pacs: 'Estudios de imagen, visor, collages, informes firmados y entrega por QR.',
  facturacion: 'Facturas con comprobante fiscal electrónico (e-CF), cobros y caja.',
  item: 'Catálogo de estudios, servicios y precios.',
  inventario: 'Existencias, lotes, entradas, salidas y alertas de stock.',
  contabilidad: 'Libro diario, plan de cuentas, períodos y reportes contables.',
  reportes: 'Estadísticas e informes por período.',
  configuracion: 'Mi empresa, documentos clínicos, servicios, seguridad, finanzas y comunicaciones.',
  usuarios: 'Cuentas, roles, permisos y solicitudes de acceso.',
  perfil: 'Tus datos, contraseña, verificación en dos pasos y sesiones.',
  // S8 (TXT-025): los que mostraban solo el nombre del grupo
  ars: 'Aseguradoras, afiliados, autorizaciones y reclamaciones a las ARS.',
  gasto_express: 'Registrar un gasto con una foto, un dictado o una línea escrita, y que se clasifique solo.',
  contactos: 'Clientes y proveedores, con su RNC, crédito y comprobante por defecto.',
  tesoreria: 'Cajas y bancos: saldos, transferencias, depósitos y conciliación.',
  compras: 'Facturas de proveedores, retenciones y el reporte 606.',
  certificacion_ecf: 'Pasos de la DGII para certificarse como emisor de e-CF.',
  plantillas: 'Modelos de recetas, órdenes, certificados y consentimientos, y sus correos.',
  cfg_empresa: 'Datos, logos, firma y sello, horarios y feriados.',
  cfg_documentos: 'Historia clínica, notas, indicaciones, certificados, evaluaciones y documentos legales.',
  cfg_servicios: 'Ajustes de PACS y de Médicos.',
  cfg_maestros: 'Ajustes de Contactos, Ítems e Inventario.',
  cfg_seguridad: 'Monitor, reglas de acceso, permisos por rol y bitácora.',
  cfg_finanzas: 'Perfil tributario, impuestos, comprobantes, caja, e-CF, ARS y contabilidad.',
  cfg_inteligencia: 'IA, APIs y el Asistente Eco.',
  cfg_hub: 'Notificaciones al paciente, canales y correo.',
};

/** [pregunta, respuesta (con **negrita**), ícono] */
export const PREGUNTAS_AYUDA: readonly [string, string, string][] = [
  ['Olvidé mi contraseña, ¿cómo entro?', 'En la pantalla de inicio pulsa **«¿Olvidaste tu contraseña?»**. Llega un enlace a tu correo registrado que vence a los pocos minutos. Si la cuenta quedó bloqueada por intentos fallidos, espera el tiempo indicado o pide a un administrador que la desbloquee.', 'key-round'],
  ['¿Cómo activo la verificación en dos pasos?', 'En **Mi perfil › Seguridad**. Escanea el código con Google Authenticator, Microsoft Authenticator o similar y guarda los códigos de respaldo. Puedes marcar un equipo de confianza para no pedir el código cada vez.', 'shield-check'],
  ['No veo un módulo en el menú', 'Cada módulo depende de un permiso. Si lo necesitas, pídelo a un administrador en **Gestionar usuarios › Permisos**.', 'lock-keyhole'],
  ['Eliminé algo por error, ¿se puede recuperar?', 'Sí. Lo eliminado va a la **papelera** de su módulo y se puede restaurar mientras no se cumpla su tiempo de retención. El expediente clínico y las facturas nunca se borran solos.', 'rotate-ccw'],
  ['¿Cómo verifica un tercero un documento?', 'Escaneando el **QR** del certificado, la receta, la orden o el informe. Se abre una página pública con el estado (válido, vencido o anulado) y datos parciales del paciente. Sin QR, se puede escribir el **código corto** impreso.', 'qr-code'],
  ['El WhatsApp o el correo no salen', 'Revisa **Configuraciones › Centro de comunicaciones**: ahí se configuran los canales y el botón «Probar» dice en palabras qué falla (clave, número, servidor). Si un proveedor se queda sin cuota, el siguiente envía solo.', 'message-circle'],
  ['¿Por qué un PDF no muestra mis cambios?', 'Algunos documentos se guardan al emitirse para que su huella coincida con la del QR. Se regeneran al **editar** el documento.', 'file-text'],
  ['La sesión se cerró sola', 'Por seguridad la sesión vence tras un tiempo sin actividad o al llegar a su duración máxima. Lo que guardaste no se pierde.', 'timer'],
  ['¿Cómo cambio el tema o los colores?', 'Con el interruptor de sol y luna del encabezado, o en **Personalizar** (paleta, vidrio, densidad y ancho). Se recuerda en ese navegador.', 'sun-moon'],
  ['¿Dónde veo qué datos guarda la clínica y mis derechos?', 'En **Privacidad y términos** (enlace del pie): qué datos tratamos, con quién los compartimos, cuánto tiempo y cómo pedir acceso, corrección o baja.', 'shield'],
];

/** [versión, fecha, ícono, novedades] (más reciente primero) */
export const NOVEDADES_AYUDA: readonly [string, string, string, string[]][] = [
  ['Noviembre 2026 (3)', '29 nov 2026', 'sparkles', [
    'Centro de ayuda y Centro legal propios de Ecognia, con búsqueda y textos actualizados.',
    'Fotos, logos, firmas y sellos se sirven desde Ecognia, sin depender del sistema anterior.',
    'Herramienta para copiar los archivos del sistema anterior a la carpeta propia.',
  ]],
  ['Noviembre 2026 (2)', '28 nov 2026', 'layout-dashboard', [
    'Panel principal según tu función, con gráficas 2D y 3D, metas y modo TV.',
    'Agenda: pantalla TV, cierre de caja con supervisor y cobros corregibles con permiso.',
    'Seguros (ARS): antigüedad por ARS, envío del lote por correo y tarifas por plan.',
  ]],
  ['Noviembre 2026 (1)', '26 nov 2026', 'receipt', [
    'Facturación electrónica (e-CF), Ventas, Compras, Tesorería y Contabilidad.',
    'Punto de venta táctil con impresoras térmicas de 58 y 80 mm.',
  ]],
];
