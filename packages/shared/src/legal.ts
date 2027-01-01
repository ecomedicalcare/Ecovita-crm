/**
 * sl-3 · Centro legal (privacidad.php del CRM, mejorado con docs/legal/marco-email-marketing.md y docs/plan-soporte-legal.md).
 * Texto versionado: cada cambio sube la versión y la fecha. **Borrador técnico pendiente de revisión por un abogado
 * dominicano** (decisión 3 del plan: hasta su visto bueno se publica el texto actual, mejorado). Las variables {clinica},
 * {rnc}, {correo}, {telefono} y {direccion} salen de Configuración › Mi empresa. «**texto**» se muestra en negrita.
 */
export type BloqueLegal =
  | { t: 'p'; x: string }
  | { t: 'h'; x: string }
  | { t: 'lista'; items: string[] }
  | { t: 'tabla'; cabeza: string[]; filas: string[][] }
  | { t: 'derechos'; items: [icono: string, titulo: string, detalle: string][] };
export interface SeccionLegal { id: string; icono: string; titulo: string; para: string; bloques: BloqueLegal[] }

export const SECCIONES_LEGAL: SeccionLegal[] = [
  { id: 'privacidad', icono: 'shield-check', titulo: 'Aviso de privacidad', para: 'Pacientes, acompañantes y usuarios', bloques: [
    { t: 'p', x: '**{clinica}**{rnc} es responsable de la información que se registra en **Ecognia**, el sistema de gestión médica integral que usa la clínica. La usamos para prestar atención médica y administrar la clínica, y la tratamos con confidencialidad.' },
    { t: 'h', x: 'Qué información tratamos' },
    { t: 'lista', items: [
      '**Pacientes:** identificación y contacto, historia clínica, estudios e imágenes, resultados, certificados, recetas, citas, seguro médico (ARS) y facturación. Los datos de salud son **datos sensibles** y reciben la máxima protección.',
      '**Usuarios del sistema:** nombre, correo, rol y permisos, y los registros de acceso y actividad (fecha, dirección IP y navegador) por seguridad y auditoría.',
      '**Empresas en convenio:** datos de contacto y los reportes de salud ocupacional que el trabajador autoriza.',
    ] },
    { t: 'h', x: 'Para qué la usamos y con qué base' },
    { t: 'lista', items: [
      '**Atención de salud:** agendar y atender consultas, emitir informes, certificados, recetas y órdenes (Ley 172-13, art. 78, y Ley 42-01).',
      '**Obligaciones legales:** facturación con comprobante fiscal, contabilidad, reportes a la ARS y a las autoridades sanitarias o judiciales cuando lo exijan.',
      '**Avisos sobre tu atención:** recordatorios y confirmaciones de citas y documentos listos, por correo, WhatsApp o SMS.',
      '**Verificación de documentos:** que un tercero compruebe un documento con su código QR, viendo solo datos parciales.',
      '**Promociones y novedades:** solo si las aceptas de forma expresa y aparte; puedes darte de baja cuando quieras (Ley 310-14).',
    ] },
    { t: 'h', x: 'Con quién la compartimos' },
    { t: 'p', x: 'Con el personal autorizado de la clínica; con el paciente o quien él autorice; con su **ARS** para autorizaciones y reclamaciones; con laboratorios o centros a los que se le refiere; con la **DGII** (facturación electrónica); con empresas en convenio dentro de lo pactado, y con autoridades cuando la ley lo exija.' },
    { t: 'p', x: 'Algunos **proveedores técnicos** procesan datos solo para prestarnos su servicio y bajo confidencialidad: alojamiento del sistema y de las copias de seguridad, correo, SMS, WhatsApp, Instagram y Messenger, y servicios de inteligencia artificial que ayudan a redactar o leer documentos y a entender lo que se escribe a la recepcionista en línea, con los nombres, cédulas y teléfonos tapados. Cuando el personal le habla al asistente con el micrófono, un proveedor convierte su voz en texto; el audio no se guarda en Ecognia. Algunos están **fuera de la República Dominicana**; por eso te lo informamos y lo hacemos con las medidas de seguridad de la sección «Protección de datos» (Ley 172-13, art. 80). A la inteligencia artificial solo se envía lo necesario para cada tarea.' },
    { t: 'h', x: 'Menores de edad' },
    { t: 'p', x: 'Los datos de menores se registran y se entregan a su madre, padre o tutor, conforme al Código para la Protección de Niños, Niñas y Adolescentes (Ley 136-03). Nunca reciben comunicaciones promocionales.' },
  ] },
  // Identidad Ecognia (Carlos, 1-ene-2027): los dos papeles, la clínica responsable y Ecognia encargada (Ley 172-13)
  { id: 'plataforma', icono: 'server-cog', titulo: 'Plataforma Ecognia', para: 'Pacientes, usuarios y auditores', bloques: [
    { t: 'p', x: '**Ecognia** es el sistema de gestión médica integral donde **{clinica}** registra y cuida tu información. La clínica decide qué datos se registran y para qué: es la **responsable**. Ecognia los guarda y procesa solo por encargo de la clínica, como **encargado del tratamiento** (Ley 172-13), y no los usa para fines propios ni los vende.' },
    { t: 'h', x: 'Cómo protege Ecognia la información' },
    { t: 'lista', items: [
      '**Conexión cifrada** en cada acceso al sistema.',
      '**Cuentas personales** con contraseña segura y verificación en dos pasos.',
      '**Permisos por rol:** cada persona ve solo lo que su trabajo necesita.',
      '**Bitácora:** cada acceso, cambio y exportación queda registrado.',
      '**Copias de seguridad** periódicas y protegidas con clave.',
      '**Archivos clínicos y firmas** que nunca son públicos: solo se abren con una sesión autorizada o un enlace privado.',
    ] },
    { t: 'h', x: 'Tus solicitudes' },
    { t: 'p', x: 'Para ver, corregir o borrar tus datos, o para cualquier duda, contacta a **{clinica}** por {correo}{telefono}. La clínica atiende tu solicitud y Ecognia le da las herramientas para cumplirla.' },
  ] },
  { id: 'datos', icono: 'database', titulo: 'Protección de datos', para: 'Pacientes, personal y auditores', bloques: [
    { t: 'p', x: 'Tratamos los datos conforme a la **Constitución (arts. 44 y 70)**, la **Ley 172-13** de protección de datos personales y la **Ley 42-01** General de Salud, que protege la confidencialidad de la información clínica.' },
    { t: 'h', x: 'Tus derechos' },
    { t: 'derechos', items: [
      ['eye', 'Acceso', 'Saber qué datos tenemos y obtener una copia.'],
      ['pencil', 'Rectificación', 'Corregir datos inexactos o incompletos.'],
      ['trash-2', 'Cancelación', 'Pedir que se supriman. Lo que la ley obliga a conservar (expediente, facturas) se bloquea en vez de borrarse, y te lo explicamos.'],
      ['hand', 'Oposición', 'Oponerte a un uso, por ejemplo a recibir promociones, en cualquier momento y sin costo.'],
    ] },
    { t: 'p', x: 'Para ejercerlos escribe a **{correo}**{telefono}. Respondemos en un máximo de **10 días hábiles** (Ley 172-13, art. 8) y podemos pedirte que confirmes tu identidad. Si no recibes respuesta, puedes acudir a la acción de **hábeas data** (Constitución, art. 70).' },
    { t: 'h', x: 'Cómo protegemos la información' },
    { t: 'lista', items: [
      'Acceso con usuario y contraseña, verificación en dos pasos, permisos por función y cierre de sesión por inactividad.',
      'Registro de actividad de cada acción y cada exportación, bloqueo por intentos fallidos y límite de consultas en las páginas públicas.',
      'Archivos clínicos, firmas y sellos en una carpeta privada: nunca tienen una dirección pública y solo se abren con sesión y permiso.',
      'Documentos con código de verificación y huella digital (SHA-256); las páginas públicas muestran datos parciales y no se indexan en buscadores.',
      'Claves y certificados cifrados, copias de seguridad cifradas y una papelera con tiempo de retención antes del borrado definitivo.',
    ] },
    { t: 'h', x: 'Cuánto tiempo la conservamos' },
    { t: 'tabla', cabeza: ['Información', 'Plazo', 'Base'], filas: [
      ['Expediente clínico, estudios e imágenes', 'El que fija la normativa sanitaria', 'Ley 42-01 y reglamento del expediente clínico (MISPAS)'],
      ['Facturas, comprobantes fiscales y contabilidad', '10 años', 'Código Tributario (Ley 11-92, art. 50) y Ley 32-23'],
      ['Registro de actividad (bitácora)', '5 años', 'Seguridad y auditoría'],
      ['Datos para promociones', 'Hasta que te des de baja', 'Tu consentimiento (Ley 172-13, art. 71)'],
    ] },
  ] },
  { id: 'terminos', icono: 'file-text', titulo: 'Términos de uso', para: 'Personal de la clínica', bloques: [
    { t: 'p', x: 'Este sistema es de uso **exclusivo del personal autorizado** de {clinica}. Al iniciar sesión aceptas estas condiciones:' },
    { t: 'lista', items: [
      '**Cuenta personal.** Tus credenciales y tu llave de acceso son intransferibles. No compartas tu contraseña ni dejes la sesión abierta en equipos compartidos.',
      '**Uso según tu función.** Consulta y modifica solo la información que tu trabajo requiere. Todo acceso queda registrado.',
      '**Confidencialidad.** La información clínica es confidencial aun después de terminar tu relación con la clínica. No la copies, fotografíes ni envíes por canales no autorizados.',
      '**Exactitud y firmas.** Registra datos veraces. Los documentos firmados electrónicamente son responsabilidad de quien los firma (Ley 126-02).',
      '**Incidentes.** Si sospechas un acceso indebido o pierdes un dispositivo con sesión abierta, avisa de inmediato a un administrador.',
      '**Incumplimiento.** El uso indebido puede conllevar la suspensión de la cuenta y las acciones legales que correspondan, incluidas las de la Ley 53-07 sobre crímenes y delitos de alta tecnología.',
    ] },
  ] },
  { id: 'cookies', icono: 'cookie', titulo: 'Cookies y almacenamiento', para: 'Todos', bloques: [
    { t: 'p', x: 'El sistema usa solo lo necesario para funcionar. **No usa cookies de publicidad ni de rastreo**, así que no hace falta pedirte permiso para ellas.' },
    { t: 'tabla', cabeza: ['Qué', 'Para qué', 'Duración'], filas: [
      ['Cookie de sesión', 'Mantenerte conectado de forma segura (solo viaja al inicio de sesión).', 'Hasta cerrar sesión o vencer'],
      ['Cookie de imágenes', 'Mostrar fotos, logos, firmas y sellos solo a quien tiene sesión.', 'La misma que la sesión'],
      ['Preferencias del navegador', 'Recordar tema claro u oscuro, Personalizar y el menú.', 'Hasta que las borres'],
    ] },
    { t: 'h', x: 'Servicios de terceros' },
    { t: 'lista', items: [
      '**Clima del encabezado:** si permites la ubicación, el navegador envía coordenadas aproximadas a Open-Meteo. Si no, no se envía nada.',
      '**Verificación humana** en el inicio de sesión (Cloudflare Turnstile o Google reCAPTCHA), para frenar ataques automáticos.',
      '**Fuentes tipográficas** de Google Fonts.',
      '**Inicio con Google o Microsoft**, cuando se use, se rige también por la política de privacidad de cada uno.',
    ] },
    { t: 'p', x: 'Puedes borrar cookies y datos del sitio desde la configuración de tu navegador; tendrás que iniciar sesión de nuevo.' },
  ] },
  { id: 'portal', icono: 'calendar-check', titulo: 'Citas en línea y documentos', para: 'Pacientes', bloques: [
    { t: 'lista', items: [
      '**Citas en línea:** la solicitud queda sujeta a confirmación de la clínica. Para cancelar o cambiar una cita, avísanos con anticipación por {telefono_texto}.',
      '**Recordatorios:** te avisamos de tus citas y de tus documentos listos por los medios que nos diste. Puedes pedir que no te escribamos por un medio en particular.',
      '**Documentos con QR:** los certificados, recetas, órdenes e informes llevan un código QR o un código corto para verificar que son auténticos. La página de verificación muestra solo datos parciales.',
      '**Pagos:** se emite el comprobante fiscal que corresponda; los precios y coberturas de la ARS se confirman en la clínica.',
    ] },
  ] },
];

/** Reemplaza las variables con los datos de la clínica. */
export interface DatosLegales { clinica: string; rnc: string; correo: string; telefono: string; direccion: string }
export function textoLegal(x: string, d: DatosLegales): string {
  return x.replace(/\{clinica\}/g, d.clinica || 'la clínica')
    .replace(/\{rnc\}/g, d.rnc ? ` (RNC ${d.rnc})` : '')
    .replace(/\{correo\}/g, d.correo || 'el correo de la clínica')
    .replace(/\{telefono_texto\}/g, d.telefono || 'teléfono')
    .replace(/\{telefono\}/g, d.telefono ? ` o llama al ${d.telefono}` : '')
    .replace(/\{direccion\}/g, d.direccion);
}
