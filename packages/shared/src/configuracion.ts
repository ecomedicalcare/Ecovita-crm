/**
 * Configuraciones de Ecognia (docs/plan-configuracion.md, versión 3 aprobada por Carlos el 23-nov-2026): las 19 pestañas
 * de configuracion.php se agrupan en 6 áreas + la pestaña Configuración del Communication Hub. Cada sección conserva
 * la clave de su pestaña del CRM (`tab`), su ícono, su color y su permiso por sección (perm_cfg_puede del CRM).
 */
export interface SeccionCfg {
  /** Clave en la dirección (/configuracion/<area>?s=<clave>). */
  clave: string;
  /** Pestaña del CRM = la sección de permiso (puede_cfg_<tab>). */
  tab: string;
  titulo: string;
  icono: string;
  color: string;
  desc: string;
  /** Ya migrada a Ecognia en esta pantalla. */
  migrada?: boolean;
  /** Se configura en otra pantalla de Ecognia (p. ej. Plantillas). */
  enlace?: { ruta: string; texto: string };
}
export interface AreaCfg {
  clave: string;
  /** Clave del menú (catálogo de Ecognia). */
  k: string;
  titulo: string;
  icono: string;
  color: string;
  desc: string;
  /** En espera (Carlos, 23-nov): se define cuando se construyan sus módulos; mientras, el área solo explica por qué. */
  espera?: string;
  secciones: SeccionCfg[];
}

const S = (clave: string, tab: string, titulo: string, icono: string, color: string, desc: string, extra: Partial<SeccionCfg> = {}): SeccionCfg =>
  ({ clave, tab, titulo, icono, color, desc, ...extra });

export const AREAS_CFG: readonly AreaCfg[] = [
  { clave: 'empresa', k: 'cfg_empresa', titulo: 'Mi empresa', icono: 'building-2', color: '#0891b2', desc: 'Datos, logos, firma y sello, horarios y feriados', secciones: [
    S('datos', 'clinica', 'Datos y contacto', 'id-card', '#0891b2', 'Identidad, contacto y redes', { migrada: true }),
    S('identidad', 'clinica', 'Identidad en documentos', 'image', '#0891b2', 'Logo principal, logo para fondos oscuros, ícono cuadrado, tamaño y posición en el papel', { migrada: true }),
    S('firma', 'clinica', 'Firma y sello', 'stamp', '#0891b2', 'Director médico, sello y así se ve en el PDF', { migrada: true }),
    S('horarios', 'horarios', 'Horarios y feriados', 'calendar-clock', '#2563eb', 'Horario de atención, agendamiento, pantalla de turnos y feriados', { migrada: true }),
    S('metas', 'metas', 'Metas del panel', 'target', '#7c3aed', 'Citas por día, inasistencia, ingreso del mes, ocupación y tiempo de informe', { migrada: true }),
  ] },
  { clave: 'documentos', k: 'cfg_documentos', titulo: 'Documentos clínicos', icono: 'files', color: '#16a34a', desc: 'Historia clínica, notas, indicaciones, certificados, evaluaciones y documentos legales', secciones: [
    S('hc', 'hc', 'Historia clínica', 'folder-heart', '#db2777', 'Expediente, signos vitales, autoguardado y PDF', { migrada: true }),
    S('notaevolucion', 'notaevolucion', 'Nota de evolución', 'notebook-pen', '#8b5cf6', 'Frases SOAP y PDF', { migrada: true }),
    S('indicaciones', 'indicaciones', 'Indicación médica', 'clipboard-list', '#ea580c', 'Plantillas, recetas y PDF', { enlace: { ruta: '/plantillas?pestana=reglas', texto: 'Abrir Plantillas' } }),
    S('certificados', 'certificados', 'Certificados', 'scroll-text', '#16a34a', 'Formato y textos de certificados', { migrada: true }),
    S('evaluaciones', 'evaluaciones', 'Evaluación médica', 'heart-pulse', '#0d9488', 'Opciones de evaluaciones médicas', { migrada: true }),
    S('legales', 'legales', 'Documentos legales', 'file-signature', '#4f46e5', 'Firmantes, modo paciente, PDF y correo de los consentimientos', { migrada: true }),
  ] },
  { clave: 'servicios', k: 'cfg_servicios', titulo: 'Servicios y operación', icono: 'stethoscope', color: '#0284c7', desc: 'PACS y Médicos', secciones: [
    S('pacs', 'pacs', 'PACS', 'monitor', '#0284c7', 'Flujo, vigencia, correo, firma y retención', { migrada: true }),
    S('especialidades', 'especialidades', 'Médicos y especialidades', 'stethoscope', '#d97706', 'Catálogo de especialidades y ficha del médico', { migrada: true }),
  ] },
  // cfg-maestros (Carlos, 28-nov-2026): Maestros es su propia sección en el menú y aquí; Ítems e Inventario vienen de Servicios
  { clave: 'maestros', k: 'cfg_maestros', titulo: 'Maestros', icono: 'library', color: '#0891b2', desc: 'Contactos, Ítems e Inventario', secciones: [
    S('contactos', 'contactos', 'Contactos', 'contact', '#0891b2', 'Clientes y proveedores: NCF, crédito y moneda por defecto, RNC y padrón de la DGII', { migrada: true }),
    S('items', 'estudios', 'Ítems', 'package', '#0891b2', 'Clasificación, numeración y preferencias del catálogo', { migrada: true }),
    S('inventario', 'inventario', 'Inventario', 'warehouse', '#0f766e', 'Alertas de stock, vencimientos, áreas y unidades', { migrada: true }),
  ] },
  { clave: 'seguridad', k: 'cfg_seguridad', titulo: 'Seguridad y accesos', icono: 'shield-half', color: '#dc2626', desc: 'Monitor, reglas de acceso, permisos por rol y bitácora', secciones: [
    S('seguridad', 'seguridad', 'Seguridad', 'shield-half', '#dc2626', 'Monitor en vivo y reglas de acceso para toda la organización', { migrada: true }),
    S('permisos', 'permisos', 'Permisos', 'shield-check', '#4f46e5', 'Resumen de los permisos por defecto de cada rol', { migrada: true }),
    S('bitacora', 'bitacora', 'Bitácora', 'history', '#0f766e', 'Quién hizo qué y cuándo en todo el sistema: filtros, antes y después, exportar', { migrada: true }),
  ] },
  { clave: 'finanzas', k: 'cfg_finanzas', titulo: 'Finanzas', icono: 'calculator', color: '#059669', desc: 'Perfil tributario, impuestos, comprobantes y, por rondas, facturación, caja, e-CF, ARS y contabilidad', secciones: [
    S('perfil', 'perfil_tributario', 'Perfil tributario', 'landmark', '#059669', 'Tipo de contribuyente, cierre fiscal y las obligaciones con la DGII que se derivan', { migrada: true }),
    S('impuestos', 'impuestos', 'Impuestos', 'percent', '#0d9488', 'ITBIS, propina, ISC y retenciones, con los predeterminados de ventas y compras', { migrada: true }),
    S('comprobantes', 'comprobantes', 'Comprobantes', 'receipt-text', '#2563eb', 'Secuencias NCF y e-NCF autorizadas, anulados (608) y numeración interna', { migrada: true }),
    S('facturacion', 'facturacion', 'Facturación', 'receipt', '#0891b2', 'PDF de la factura, validez de las cotizaciones y mensajes al enviarlas', { migrada: true }),
    S('sucursales', 'sucursales', 'Sucursales y vendedores', 'building-2', '#0e7490', 'Sucursales donde se factura, tipos de vendedor y quién vende en cada una', { migrada: true }),
    S('caja', 'caja', 'Caja', 'banknote', '#ca8a04', 'Turno obligatorio para cobrar, fondo sugerido, arqueo y diferencia tolerada', { migrada: true }),
    S('compras', 'compras', 'Compras', 'shopping-cart', '#ea580c', 'Cuentas del asiento de las facturas de proveedor, retenciones y predeterminados del 606', { migrada: true }),
    S('ecf', 'facturacion_electronica', 'Facturación electrónica', 'shield-check', '#7c3aed', 'Asistente para configurar el e-CF (directo DGII o proveedor), verificarlo y activarlo', { migrada: true }),
    S('contabilidad', 'contabilidad', 'Contabilidad', 'calculator', '#9333ea', 'Diarios y cuentas de los asientos automáticos, cierre del año y Gasto Express con IA', { migrada: true }),
  ] },
  // cfg-nom (Carlos 16-dic-2026): todo lo que se configura de Nómina y del ponche vive aquí; cada sección con el permiso de Nómina
  { clave: 'nomina', k: 'cfg_nomina', titulo: 'Nómina y personal', icono: 'banknote', color: '#0f766e', desc: 'Reglas de ley, conceptos, estructura, banco, honorarios y ponche', secciones: [
    S('ley', 'nomina_ley', 'Reglas de ley', 'scale', '#0f766e', 'TSS, ISR con su escala y salario mínimo según el tamaño de la empresa', { migrada: true }),
    S('conceptos', 'nomina_conceptos', 'Conceptos', 'list-checks', '#0891b2', 'Ingresos y descuentos de la nómina con su cuenta contable', { migrada: true }),
    S('estructura', 'nomina_estructura', 'Estructura', 'folder-tree', '#4f46e5', 'Departamentos, cargos con su escala salarial y centros de costo', { migrada: true }),
    S('banco', 'nomina_banco', 'Banco y declaraciones', 'landmark', '#059669', 'Formato del archivo del banco y de las declaraciones a la TSS y la DGII', { migrada: true }),
    // hon-3b2 (L11): con qué cuenta y concepto se registra la compra del médico, y el día de pago sugerido
    S('honorarios', 'nomina_honorarios', 'Honorarios', 'stethoscope', '#be185d', 'Cuenta de gasto, concepto y día de pago de los honorarios médicos', { migrada: true }),
    S('turnos', 'ponche_turnos', 'Ponche: turnos y sedes', 'clock', '#2563eb', 'Turnos de trabajo y la ubicación de cada sede para marcar con el teléfono', { migrada: true }),
    S('ponche', 'ponche_reglas', 'Ponche: reglas', 'timer', '#d97706', 'Tolerancias, tardanzas, horas extra y kiosco', { migrada: true }),
    S('relojes', 'ponche_relojes', 'Relojes', 'fingerprint', '#7c3aed', 'Relojes de ponche, su conexión y el código de cada persona', { migrada: true }),
  ] },
  { clave: 'inteligencia', k: 'cfg_inteligencia', titulo: 'Inteligencia', icono: 'sparkles', color: '#7c3aed', desc: 'IA y APIs + Asistente Eco',
    espera: 'Se define cuando se desarrolle Eco IA (docs/plan-asistente-ia.md): ahí se sabrá qué ajustes exactos lleva.', secciones: [
    S('ia', 'ia', 'IA y APIs', 'sparkles', '#7c3aed', 'Proveedor de IA, claves y qué módulos la usan'),
    S('asistente', 'asistente', 'Asistente IA', 'radio', '#0ea5e9', 'Eco: personalidad, voz, recorridos, lo que no entendió y quién la usa'),
  ] },
];

/** Lo de comunicación vive en el Communication Hub (menú Comunicación › Configuración). */
export const SECCIONES_HUB: readonly SeccionCfg[] = [
  S('notificaciones', 'notificaciones', 'Notificaciones', 'bell', '#7c3aed', 'Canales, recordatorios y plantillas de correo', { migrada: true }),
  S('smtp', 'smtp', 'Correo SMTP', 'mail', '#0ea5e9', 'Servidor de envío de correos', { migrada: true }),
];

/** Pestaña del CRM (?tab=) → dirección nueva. */
export function rutaDeTabCrm(tab: string): string {
  for (const a of AREAS_CFG) {
    const s = a.secciones.find((x) => x.tab === tab);
    if (s) return `/configuracion/${a.clave}?s=${s.clave}`;
  }
  const h = SECCIONES_HUB.find((x) => x.tab === tab);
  return h ? `/configuracion/hub?s=${h.clave}` : '/configuracion';
}

/** Secciones que solo configura el superadministrador (perm_cfg_puede del CRM). */
export const CFG_SOLO_SUPER = ['smtp', 'seguridad', 'permisos'] as const;

// ── Mi empresa › Clínica (guardar_clinica de configuracion-actions.php) ──
export const TEXTOS_CLINICA = [
  'clinic_name', 'clinic_nombre_com', 'clinic_rnc', 'clinic_especialidad', 'clinic_address', 'clinic_habilitacion', 'clinic_maps_url',
  'clinic_phone', 'clinic_whatsapp', 'clinic_email', 'clinic_website', 'clinic_slogan',
  'clinic_facebook', 'clinic_instagram', 'clinic_twitter', 'clinic_tiktok',
  'clinic_director', 'clinic_exequatur', 'clinic_director_cmd', 'clinic_director_cargo',
] as const;
export const NUMEROS_CLINICA = {
  logo_sidebar_width_px: [80, 240, 170], logo_sidebar_height_px: [30, 100, 64], logoadmin_width_px: [30, 58, 54], logoadmin_height_px: [30, 58, 54],
  clinic_logo_width_mm: [8, 60, 22], clinic_logo_height_mm: [0, 40, 0], clinic_sello_size_mm: [10, 60, 25], clinic_sello_legal_mm: [20, 55, 44],
} as const satisfies Record<string, readonly [number, number, number]>;
export const BOOLS_CLINICA = [
  'clinic_logo_mostrar', 'clinic_sello_mostrar', 'clinic_sello_legal_mostrar',
  // logo-3: dónde sale el logo, un interruptor por grupo (clinic_logo_mostrar = documentos clínicos) y el ticket en B/N
  'logo_legales_mostrar', 'logo_facturas_mostrar', 'logo_tickets_mostrar', 'logo_correos_mostrar', 'logo_reserva_mostrar', 'logo_ticket_bn',
] as const;
/** Imágenes: clave de la ruta guardada, título y si es privada (firma y sello nunca públicos). */
export const IMAGENES_CLINICA = {
  marca_logo_path: ['Logo del menú · modo claro', false], marca_logo_white_path: ['Logo del menú · modo oscuro', false],
  marca_icono_path: ['Ícono del menú cerrado · claro', false], marca_icono_white_path: ['Ícono del menú cerrado · oscuro', false],
  clinic_logo_path: ['Logo principal', false], clinic_logo_white_path: ['Logo para fondos oscuros', false], clinic_icono_path: ['Ícono cuadrado', false],
  clinic_director_firma_path: ['Firma del director', true], clinic_sello_path: ['Sello de la clínica', true],
} as const satisfies Record<string, readonly [string, boolean]>;

/** Opciones de lista (logo-2): la primera es la de siempre. */
export const OPCIONES_CLINICA = { clinic_logo_alinear: ['izquierda', 'centro', 'derecha'] } as const;

/**
 * Tope del logo por papel (logo-2, propuesta-logo-clinica §2.2.4): ancho y alto máximos en mm. Lo configurado se respeta
 * hasta el tope de cada papel, así el mismo ajuste sirve para la carta y para el ticket de 58 mm.
 */
export const PAPELES_LOGO = {
  carta: ['Carta', 216, 60, 30], media: ['Media carta', 140, 50, 24], a5: ['A5', 148, 50, 24], t80: ['Ticket 80 mm', 72, 48, 18], t58: ['Ticket 58 mm', 48, 36, 14],
} as const satisfies Record<string, readonly [string, number, number, number]>;
export type PapelLogo = keyof typeof PAPELES_LOGO;

/** Medida del logo en un papel: el ancho configurado hasta el tope; el alto (0 = automático) también. */
export function logoEnPapel(papel: PapelLogo, anchoMm: number, altoMm: number): { ancho: number; alto: number } {
  const [, , maxAncho, maxAlto] = PAPELES_LOGO[papel];
  return { ancho: Math.min(Math.max(0, anchoMm), maxAncho), alto: altoMm > 0 ? Math.min(altoMm, maxAlto) : 0 };
}

export type TextoClinica = (typeof TEXTOS_CLINICA)[number];
export type OpcionClinica = keyof typeof OPCIONES_CLINICA;
export type NumeroClinica = keyof typeof NUMEROS_CLINICA;
export type BoolClinica = (typeof BOOLS_CLINICA)[number];
export type ImagenClinica = keyof typeof IMAGENES_CLINICA;
export type AjustesClinica = Record<TextoClinica, string> & Record<NumeroClinica, number> & Record<BoolClinica, boolean>
  & { [K in OpcionClinica]: (typeof OPCIONES_CLINICA)[K][number] };
export type ClaveClinica = keyof AjustesClinica;

export interface DatosClinicaCfg {
  ajustes: AjustesClinica;
  /** Imagen lista para mostrar (data URI o ruta del CRM) por clave; null = sin imagen. */
  imagenes: Record<ImagenClinica, string | null>;
  ultimo: { fecha: string; por: string } | null;
  puede: boolean;
}

/** Perfil completo de la clínica ($clChequeo del CRM): etiqueta → ¿está? */
export function chequeoClinica(a: AjustesClinica, img: Record<ImagenClinica, string | null>): [string, boolean][] {
  const t = (k: TextoClinica) => a[k].trim() !== '';
  return [
    ['Nombre legal', t('clinic_name')], ['RNC', t('clinic_rnc')], ['Dirección', t('clinic_address')], ['Teléfono', t('clinic_phone')],
    ['WhatsApp', t('clinic_whatsapp')], ['Correo', t('clinic_email')], ['Sitio web', t('clinic_website')], ['Slogan', t('clinic_slogan')],
    ['Habilitación MSP', t('clinic_habilitacion')], ['Ubicación en el mapa', t('clinic_maps_url')], ['Director médico', t('clinic_director')],
    ['Exequátur', t('clinic_exequatur')], ['Firma del director', !!img.clinic_director_firma_path], ['Logo principal', !!img.clinic_logo_path],
    ['Logo para fondos oscuros', !!img.clinic_logo_white_path], ['Sello', !!img.clinic_sello_path],
    ['Facebook o Instagram', t('clinic_facebook') || t('clinic_instagram')],
  ];
}

// ── Centro de configuración ──
export interface PuntoPuesta { clave: string; texto: string; ok: boolean; ruta: string }
export interface CambioCfg { id: number; fecha: string; por: string; descripcion: string; claves: string[]; deshacer: boolean }
export interface CentroCfg {
  puesta: PuntoPuesta[];
  cambios: CambioCfg[];
  /** Áreas → secciones que la persona puede configurar (tab). */
  permitidas: string[];
  superadmin: boolean;
}
