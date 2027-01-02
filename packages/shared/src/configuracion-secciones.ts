import { OBS_DEFECTO_EVAL, TEXTOS_EVAL } from './evaluacion-campos.js';
import { AREAS_INV0, UNIDADES_INV0 } from './inventario.js';
import { MOMENTOS } from './configuracion-hub.js';
import { TIPOS_PROV, k2, type CanalProv } from './comunicacion-proveedores.js';
import { PROVEEDORES_IA } from './ia-proveedores.js';
import { MODULOS_IA, TOPE_IA } from './ia-gasto.js';

/**
 * Ajustes «sencillos» de las secciones de Configuraciones (clave/valor de configuracion_clinica), descritos una vez:
 * tipo, límites y valor por defecto, iguales a los de configuracion-actions.php. La API valida con esto y la pantalla
 * arma su borrador. Las reglas especiales (formato del expediente, listas, frases) van aparte en la API.
 */
export type CampoCfg =
  | { t: 'bool'; d: boolean }
  | { t: 'int'; d: number; min: number; max: number; ops?: readonly number[] }
  | { t: 'txt'; d: string; max: number; ops?: readonly string[]; /** vacío vuelve al valor por defecto */ vacioDef?: boolean }
  | { t: 'json'; d: unknown };

/** Correo del informe PACS (pacs_informe_email_* del CRM). Variables: {nombre} {apellido} {numero_estudio} {tipo_estudio} {modalidad} {centro}. */
export const PACS_ASUNTO0 = 'Informe médico — {numero_estudio} — {nombre}';
export const PACS_CUERPO0 = 'Estimado/a {nombre},\n\nAdjunto encontrará su informe médico del estudio {numero_estudio} ({tipo_estudio} — {modalidad}).\n\nSi tiene alguna pregunta, no dude en contactarnos.\n\nAtentamente,\n{centro}';
export const CERT_FMT = '{PREFIJO}-{YYYY}-{NNNNNN}';
export const CERT_LEGAL = 'El presente certificado ha sido expedido de acuerdo con las disposiciones legales vigentes en la República Dominicana y es válido únicamente para los fines indicados.';
const b = (d: boolean): CampoCfg => ({ t: 'bool', d });
const n = (d: number, min: number, max: number, ops?: readonly number[]): CampoCfg => ({ t: 'int', d, min, max, ops });
const x = (d: string, max: number, ops?: readonly string[], vacioDef = false): CampoCfg => ({ t: 'txt', d, max, ops, vacioDef });
/** hub-3: respaldo automático, orden, límite de la ranura 1 y los campos de las ranuras 2 y 3 de un canal. */
function provCampos(c: CanalProv): Record<string, CampoCfg> {
  const p = c === 'whatsapp' ? 'wa' : c, tipos = TIPOS_PROV[c].map((t) => t.k);
  const r: Record<string, CampoCfg> = { [`${p}_respaldo`]: b(true), [`${p}_orden`]: x('1,2,3', 10, ['1,2,3', '1,3,2', '2,1,3', '2,3,1', '3,1,2', '3,2,1']),
    [`${p}1_limite`]: n(0, 0, 10_000_000), [`${p}1_periodo`]: x('dia', 3, ['dia', 'mes']) };
  for (const m of [2, 3]) Object.assign(r, {
    [k2(c, m, 'activo')]: b(false), [k2(c, m, 'tipo')]: x(tipos[0]!, 20, tipos), [k2(c, m, 'nombre')]: x('', 60), [k2(c, m, 'cuenta')]: x('', 255), [k2(c, m, 'clave')]: x('', 500),
    [k2(c, m, 'origen')]: x('', 255), [k2(c, m, 'host')]: x('', 255), [k2(c, m, 'puerto')]: n(587, 1, 65535), [k2(c, m, 'cifrado')]: x('tls', 4, ['tls', 'ssl', 'none']),
    [k2(c, m, 'plantilla')]: x('', 100), [k2(c, m, 'limite')]: n(0, 0, 10_000_000), [k2(c, m, 'periodo')]: x('dia', 3, ['dia', 'mes']) });
  return r;
}

export const ESQUEMAS_CFG = {
  hc: {
    hc_expediente_formato: x('HC-{YYYY}-{NNNNN}', 40, undefined, true), hc_numero_inicio: n(1, 1, 99_999_999), hc_retencion_anos: n(10, 5, 50),
    hc_autosave_seg: n(45, 15, 300, [15, 30, 45, 60, 90, 120, 300]), hc_peso_unidad: x('kg', 2, ['kg', 'lb']),
    hc_cerrar_requiere_diagnostico: b(true), hc_alerta_alergias: b(true), hc_notas_privadas: b(true),
    hc_tipos_sangre_custom: { t: 'json', d: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] },
    hc_pdf_membrete: b(true), hc_pdf_firma_digital: b(true), hc_texto_pie_pdf: x('Documento confidencial de uso exclusivo del personal médico autorizado.', 300),
  },
  notaevolucion: {
    notaevol_pdf_firma: b(true), notaevol_pdf_sello_medico: b(true), notaevol_frases: { t: 'json', d: {} },
  },
  certificados: {
    cert_prefijo: x('CERT', 10, undefined, true), cert_numero_inicio: n(1, 1, 99_999_999), cert_formato_numero: x(CERT_FMT, 60, undefined, true),
    cert_vigencia_default_dias: n(90, 1, 365), cert_pdf_sello: b(true), cert_pdf_firma_medico: b(true), cert_pdf_sello_medico: b(true),
    cert_pdf_qr_verificacion: b(false), cert_validar_firma_sello: b(false), cert_requiere_evaluacion: b(false), cert_pdf_texto_legal: b(false),
    cert_texto_legal: x(CERT_LEGAL, 1000), cert_texto_pie: x('', 500),
  },
  evaluaciones: {
    eval_vigencia_dias_default: n(90, 0, 3650), eval_tox_normal_texto: x('Negativo', 60, undefined, true), eval_obs_default: x(OBS_DEFECTO_EVAL, 2000),
    eval_examen_normal_nuevo: b(true), eval_aptitud_siempre: b(false), eval_pdf_firma: b(true), eval_pdf_sello_medico: b(true), eval_pdf_confidencial: b(true),
    eval_pdf_sello_posicion: x('debajo', 6, ['debajo', 'lado']),
    eval_texto_declaracion: x(TEXTOS_EVAL.eval_texto_declaracion, 2000, undefined, true), eval_texto_autorizacion: x(TEXTOS_EVAL.eval_texto_autorizacion, 2000, undefined, true),
    eval_texto_confidencial: x(TEXTOS_EVAL.eval_texto_confidencial, 2000, undefined, true),
  },
  legales: {
    dl_mayoria_edad: n(18, 14, 21), dl_rep_menor: b(true), dl_rep_cedula_req: b(false), dl_testigo: x('opcional', 12, ['opcional', 'obligatorio', 'oculto']), dl_medico_req: b(false),
    dl_k_bienvenida: x('Este documento es para usted. Léalo con calma: puede agrandar la letra o escucharlo en voz alta.', 300, undefined, true),
    dl_k_despedida: x('Por favor, devuelva el dispositivo al personal.', 160, undefined, true), dl_k_voz: b(true), dl_k_letra: n(100, 100, 130, [100, 115, 130]),
    dl_k_lectura_min: n(0, 0, 600), dl_k_salida_seg: n(2, 1, 5), dl_pdf_color: x('#0891b2', 7), dl_pdf_papel: x('Letter', 6, ['Letter', 'A4', 'Legal']),
    dl_pdf_qr: b(true), dl_pdf_huella: b(true), dl_pdf_ip: b(true), dl_pdf_lectura: b(true),
    dl_pdf_pie: x('Documento firmado electrónicamente. La firma, la fecha y la huella SHA-256 quedan registradas y pueden verificarse con el código QR. La información de salud es confidencial y se trata conforme a la Ley 172-13 de protección de datos personales.', 600),
    dl_correo_asunto: x('Su {documento} · {clinica}', 160, undefined, true),
    dl_correo_mensaje: x('Le enviamos adjunto su documento «{documento}» en formato PDF.\nGuárdelo en un lugar seguro: contiene información personal y de salud.', 1500, undefined, true),
    dl_pend_dias: n(3, 1, 60),
  },
  /** Metas del panel principal (Dashboard dash-6, decisión 8 de Carlos): 0 = sin meta. Se ven como línea punteada y bullet chart. */
  /** Maestros › Contactos (cfg-maestros): lo que se propone al crear un contacto y las reglas al guardarlo. */
  contactos: {
    cto_ncf_con_rnc: x('B01', 3, ['B01', 'B02', 'B14', 'B15', 'E31', 'E32', 'E44', 'E45']), cto_ncf_sin_rnc: x('B02', 3, ['B02', 'E32']),
    cto_dias_credito: n(0, 0, 365), cto_limite_credito: n(0, 0, 999_999_999), cto_moneda: x('DOP', 3, ['DOP', 'USD', 'EUR']),
    cto_rnc_proveedor: b(false), cto_padron: b(true), cto_cedula_dudosa: b(true),
    // Consulta de cédula en la JCE (docs/plan-jce.md): apagada hasta que exista el convenio; la clave es secreta (CFG_SECRETOS)
    jce_activo: b(false), jce_url: x('', 300), jce_usuario: x('', 120), jce_clave: x('', 300),
  },
  metas: {
    dash_meta_citas_dia: n(0, 0, 2000), dash_meta_inasistencia: n(0, 0, 100), dash_meta_ingreso_mes: n(0, 0, 999_999_999),
    dash_meta_ocupacion: n(0, 0, 100), dash_meta_informe_horas: n(0, 0, 720),
  },
  inventario: {
    inv_dias_por_vencer: n(60, 7, 365), inv_factor_por_reponer: x('1.5', 5), inv_areas: { t: 'json', d: AREAS_INV0 }, inv_unidades: { t: 'json', d: UNIDADES_INV0 },
  },
  /** Reglas de seguridad de toda la organización (seg_politica): los tiempos en segundos, como el CRM; la vista los muestra en minutos. */
  seguridad: {
    session_lifetime: n(3600, 300, 86400), seg_sesion_max_horas: n(12, 0, 72), seg_sesiones_default: n(0, 0, 10),
    max_login_attempts: n(5, 3, 20), login_timeout: n(900, 60, 86400), seg_ip_max_intentos: n(20, 5, 200),
    pwd_min_length: n(10, 8, 64), password_expiry_days: n(0, 0, 365), pwd_require_uppercase: b(true), pwd_require_numbers: b(true), pwd_require_special: b(false), seg_pwd_sin_datos: b(true),
    seg_2fa_obligatorio: x('administradores', 16, ['ninguno', 'superadmin', 'administradores', 'todos']), seg_confianza_dias: n(30, 0, 90),
    seg_registro_publico: b(true), seg_avisar_registro: b(true), seg_avisar_cambios: b(true), seg_reset_minutos: n(30, 10, 120),
  },
  smtp: {
    smtp_host: x('', 255), smtp_port: n(587, 25, 65535), smtp_encryption: x('tls', 4, ['tls', 'ssl', 'none']), smtp_username: x('', 255), smtp_password: x('', 255),
    smtp_from_email: x('', 255), smtp_from_name: x('', 120), smtp_admin_email: x('', 255), brevo_api_key: x('', 200),
    ...provCampos('correo'),
  },
  notificaciones: {
    send_patient_email: b(true), send_admin_email: b(true), send_whatsapp: b(false), send_sms: b(false),
    send_confirmation: b(true), send_reminder: b(true), reminder_only_confirmed: b(false), send_cancellation: b(true), send_thank_you: b(false), send_noshow: b(true),
    send_preparacion: b(false), send_resultados: b(false), send_encuesta: b(false), send_cumpleanos: b(false), encuesta_horas: n(24, 1, 168), encuesta_url: x('', 300),
    send_daily_summary_admin: b(false), notify_admin_new_booking_email: b(true), notify_admin_reminder_email: b(false), notify_admin_new_booking_whatsapp: b(false),
    reminder_schedule: { t: 'json', d: [{ clave: 'r_1', horas_antes: 24, etiqueta: 'Recordatorio (24 h antes)', canal: 'email', activo: 1 }] },
    ...Object.fromEntries(MOMENTOS.flatMap((m) => [[m.asunto, x('', 200)], [m.cuerpo, x('', 4000)]])),
    // hub-2: SMS (Twilio), WhatsApp (WATI) y el resumen diario al administrador (mismas claves del CRM)
    twilio_account_sid: x('', 100), twilio_auth_token: x('', 100), twilio_from_number: x('', 30),
    sms_confirm_template: x('', 480), sms_cancel_template: x('', 480), sms_complete_template: x('', 480),
    whatsapp_phone_number_id: x('', 60), whatsapp_api_token: x('', 500), whatsapp_template_name: x('', 100), whatsapp_template_message: x('', 1000),
    admin_digest_enabled: b(false), admin_digest_hora: x('07:00', 5), admin_digest_email: b(true), admin_digest_whatsapp: b(false), admin_digest_sms: b(false),
    admin_digest_email_subject: x('', 200), admin_digest_email_template: x('', 4000), admin_digest_texto_template: x('', 1000),
    ...provCampos('sms'), ...provCampos('whatsapp'),
  },
  /** Finanzas › Perfil tributario (fin-1): decide las obligaciones fiscales (docs/plan-finanzas.md §3). */
  perfil_tributario: {
    fis_tipo_contribuyente: x('juridica', 16, ['juridica', 'fisica', 'rst_ingresos', 'rst_compras']), fis_mes_cierre: n(12, 1, 12),
    fis_tiene_empleados: b(true), fis_agente_retencion: b(true), fis_anticipos_isr: b(true), fis_itbis_regimen: x('exento', 12, ['normal', 'exento', 'proporcional']),
    fis_paga_exterior: b(false), fis_actividad: x('', 200),
  },
  /** Finanzas › Comprobantes (fin-2): tipo de NCF según el cliente, avisos y numeración interna de documentos. */
  comprobantes: {
    ncf_tipo_consumidor: x('B02', 4), ncf_tipo_contribuyente: x('B01', 4), ncf_tipo_gobierno: x('B15', 4),
    ncf_alerta_vence_dias: n(30, 1, 180), ncf_alerta_restantes: n(20, 1, 100000),
    fact_prefijo_interno: x('FAC', 6), cot_prefijo: x('COT', 6), rec_prefijo: x('REC', 6),
  },
  /** Finanzas › Facturación (fin-4c): PDF de la factura, validez de cotizaciones y mensajes al enviarla. */
  facturacion: {
    fact_pdf_formato: x('carta', 6, ['carta', 'media', 'a5']), fact_pdf_marca_agua: b(true), fact_pdf_sello: b(true),
    fact_pdf_pie: x('Gracias por su confianza.', 200, undefined, true), fact_pdf_terminos: x('', 1000),
    // fac-2: modalidad del impreso de los NCF de papel (B01/B02…): «clásico» con firmas y sello de recibo pagado, o «moderno»
    fact_pdf_modelo_b: x('clasico', 10, ['clasico', 'moderno']), fact_pdf_recibo_pagado: b(true), fact_pdf_firmas: b(true),
    cot_validez_dias: n(15, 1, 120), agenda_factura_auto: b(true), fact_ticket_ancho: n(80, 58, 80, [58, 80]), fact_ticket_logo: b(true),
    fact_envio_asunto: x('{documento} {numero} — {centro}', 200, undefined, true),
    fact_envio_cuerpo: x('Hola {cliente}:\n\nLe compartimos su {documento} {numero} por {total}.{vence}\n\nPuede verla y descargarla aquí: {enlace}\n\nGracias por su confianza.\n{centro}\n{telefono_centro}', 4000, undefined, true),
    fact_envio_wa: x('Hola {cliente} 👋\nLe compartimos su *{documento} {numero}* de {centro} por *{total}*.{vence}\n\n📄 Véala y descárguela aquí: {enlace}', 1000, undefined, true),
  },
  /** Finanzas › Sucursales y vendedores (fac-1): si se puede elegir otro vendedor al facturar y si el vendedor sale en el impreso. */
  sucursales: { fac_vendedor_cambiar: b(true), fac_vendedor_imprimir: b(true) },
  /** Finanzas › Caja (fin-4c): turno obligatorio para cobrar, fondo sugerido, diferencia tolerada y arqueo por billetes. */
  caja: {
    caja_obligatoria: b(true), caja_fondo_sugerido: n(0, 0, 10000000), caja_diferencia_tolerada: n(100, 0, 1000000), caja_conteo_billetes: b(true), caja_cierre_ciego: b(false),
    caja_prefijo: x('CAJ', 6),
    // pos-3 (Carlos, 26-nov): (a) «diferido» = modelo 3.2 de la DGII (por defecto) o (b) «serie_b» = modelo 4.2; números reservados por equipo
    pos_offline_modo: x('diferido', 10, ['diferido', 'serie_b']), pos_bloque_tamano: n(200, 20, 2000),
  },
  /** Finanzas › Contabilidad (fin-8a; Ventas en fin-8c): diarios y cuentas de los asientos automáticos, cierre, período obligatorio y Gasto Express. */
  contabilidad: {
    diario_gastos_id: n(0, 0, 1e12), diario_movimientos_id: n(0, 0, 1e12), diario_ingresos_caja_id: n(0, 0, 1e12), diario_ingresos_banco_id: n(0, 0, 1e12),
    diario_cierre_id: n(0, 0, 1e12), cuenta_gastos_defecto_id: n(0, 0, 1e12), cuenta_itbis_compras_id: n(0, 0, 1e12), cuenta_resultado_ejercicio_id: n(0, 0, 1e12),
    vta_diario_id: n(0, 0, 1e12), vta_cuenta_cxc_id: n(0, 0, 1e12), vta_cuenta_ingresos_id: n(0, 0, 1e12), vta_cuenta_itbis_id: n(0, 0, 1e12), vta_cuenta_descuentos_id: n(0, 0, 1e12),
    vta_cuenta_cobro_efectivo_id: n(0, 0, 1e12), vta_cuenta_cobro_tarjeta_id: n(0, 0, 1e12), vta_cuenta_cobro_banco_id: n(0, 0, 1e12), vta_cuenta_cobro_seguro_id: n(0, 0, 1e12), vta_cuenta_itbis_nc_id: n(0, 0, 1e12),
    contab_exigir_periodo: b(false), gx_ia_activa: b(true), gx_ia_texto: b(true), gx_ia_tope_dia: n(150, 0, 1000),
  },
  /** Finanzas › Compras (fin-7c1): cuentas del asiento de las facturas de proveedor, diario y predeterminados del 606. */
  compras: {
    cmp_cuenta_cxp_id: n(0, 0, 1e12), cmp_cuenta_ret_itbis_id: n(0, 0, 1e12), cmp_cuenta_ret_isr_id: n(0, 0, 1e12), cmp_diario_id: n(0, 0, 1e12),
    cmp_itbis_costo: b(true), cmp_tipo_bienes: x('02', 2), cmp_dias_credito: n(30, 0, 365), cmp_prefijo: x('CP', 6),
  },
  /** Finanzas › Facturación electrónica (fin-5b): el asistente que configura y verifica el e-CF; los secretos van cifrados aparte. */
  facturacion_electronica: {
    ecf_modo: x('papel', 12, ['papel', 'electronico']), ecf_conector: x('directo', 10, ['directo', 'proveedor']), ecf_ambiente: x('pruebas', 14, ['pruebas', 'certificacion', 'produccion']),
    ecf_req_autorizacion: b(false), ecf_req_certificado: b(false),
    ecf_url_base: x('https://ecf.dgii.gov.do', 200), ecf_url_fc: x('https://fc.dgii.gov.do', 200), ecf_url_estatus: x('https://statusecf.dgii.gov.do/api/estatusservicios/obtenerestatus', 300),
    ecf_prov_nombre: x('', 80), ecf_prov_url: x('', 300), ecf_prov_auth: x('bearer', 8, ['bearer', 'header']), ecf_prov_auth_header: x('X-Api-Key', 60),
    ecf_prov_ruta_prueba: x('/', 200), ecf_prov_ruta_emitir: x('', 200), ecf_prov_ruta_estado: x('', 200),
  },
  especialidades: {
    md_autoperfil: b(true), ficha_medica_mostrar_horarios: b(true), ficha_medica_mostrar_notas: b(true), ficha_medica_mostrar_sello_centro: b(true),
    ficha_medica_mostrar_sello_medico: b(true), ficha_medica_mostrar_firma: b(true), ficha_medica_formato_papel: x('Letter', 6, ['Letter', 'A4']),
    ficha_medica_pie_texto: x('Documento generado por el sistema. Uso interno administrativo.', 500, undefined, true),
    firma_medico_height_mm: n(12, 6, 30), firma_medico_width_mm: n(45, 20, 90), sello_medico_size_mm: n(22, 10, 50), sello_medico_ancho_mm: n(30, 10, 60), sello_medico_alto_mm: n(18, 10, 60),
  },
  pacs: {
    pacs_lista_vista: x('paciente', 8, ['paciente', 'estudio']), pacs_recordatorio_dias: n(3, 1, 30), pacs_recordatorio_activo: b(false), pacs_vigencia_meses: n(6, 1, 24),
    pacs_informe_email_subject: x(PACS_ASUNTO0, 200, undefined, true), pacs_informe_email_template: x(PACS_CUERPO0, 4000, undefined, true), pacs_envio_imagenes: x('collages', 10, ['collages', 'imagenes', 'ninguna']),
    pacs_pdf_firma: b(true), pacs_pdf_sello_tipo: x('medico', 8, ['medico', 'clinico', 'ambos', 'ninguno']), pacs_pdf_sello_mm: n(40, 15, 60), pacs_verificar_firma_sello: b(false),
    pacs_purga_activa: b(false), pacs_purga_meses: n(60, 12, 240), pacs_purga_base: x('firma', 8, ['firma', 'estudio']), pacs_purga_cancelados: b(true),
    pacs_purga_sin_informe: b(false), pacs_purga_proteger_ultimo: b(true), pacs_purga_lote: n(25, 1, 100, [10, 25, 50, 100]),
    pacs_ia_activa: b(true), pacs_ia_limite_diario: n(20, 1, 1000),
  },
  /** ia-inf-1: Inteligencia › IA y APIs (las claves son secretas: CFG_SECRETOS). */
  ia: {
    ia_proveedor: x('claude', 8, PROVEEDORES_IA.map((p) => p.k)),
    // Si la principal falla o se queda sin saldo; vacío = ninguna
    ia_respaldo: x('', 8, ['', ...PROVEEDORES_IA.map((p) => p.k)]),
    // El tope de Eco (eco_ia_tope_mes) se guarda en su panel
    ...Object.fromEntries(MODULOS_IA.filter((m) => m.k !== 'eco').map((m) => [m.tope, n(m.def, TOPE_IA.min, TOPE_IA.max)])),
    ...Object.fromEntries(PROVEEDORES_IA.flatMap((p) => [[p.clave, x('', 300)], [p.modelo, x(p.modeloDef, 80, undefined, true)]])),
  },
} as const satisfies Record<string, Record<string, CampoCfg>>;
export type TabEsquema = keyof typeof ESQUEMAS_CFG;

/** certFormatoNumero de includes/certificados-numero.php: el formato limpio o null si no sirve (se usará el de siempre). */
export function formatoCertValido(f0: string): string | null {
  let f = f0.trim();
  if (!f || f === '{PREFIJO}-{YYYY}-{NNNNN}') return CERT_FMT;
  f = f.replace(/[^A-Za-z0-9\-_/.{}]/g, '');
  if (!/\{N{3,8}\}/.test(f)) f = `${f.replace(/-+$/, '')}-{NNNNNN}`;
  if ((f.match(/\{N{3,8}\}/g) ?? []).length > 1) return null;
  if (/\{(?!PREFIJO\}|YYYY\}|YY\}|MM\}|N{3,8}\})[^}]*\}/.test(f)) return null;
  const [p, s, pad] = partesCert(f, 'XXXXXXXXXX');
  return p.length + pad + s.length <= 30 ? f : null;
}
/** [antes del correlativo, después, dígitos] con la fecha de hoy (certFormatoPartes). */
export function partesCert(f: string, pref: string, d = new Date()): [string, string, number] {
  const y = String(d.getFullYear());
  const t = f.replace(/\{PREFIJO\}/g, pref).replace(/\{YYYY\}/g, y).replace(/\{YY\}/g, y.slice(2)).replace(/\{MM\}/g, String(d.getMonth() + 1).padStart(2, '0'));
  const m = /\{(N{3,8})\}/.exec(t);
  return m ? [t.slice(0, m.index), t.slice(m.index + m[0].length), m[1]!.length] : [`${t}-`, '', 6];
}
export const prefijoCert = (p: string) => p.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 10) || 'CERT';
export type ValorCfg = boolean | number | string | unknown;
export interface DatosSeccionCfg {
  ajustes: Record<string, ValorCfg>;
  /** Datos de apoyo de la sección (p. ej. el próximo expediente). */
  extra: Record<string, unknown>;
  ultimo: { fecha: string; por: string } | null;
}

/** Vista previa del formato del expediente ({YYYY} {YY} {MM} {NNNNN}) con un número. */
export function formatoExpediente(fmt: string, num: number, fecha = new Date()): string {
  const y = String(fecha.getFullYear());
  return fmt.replace(/\{YYYY\}/g, y).replace(/\{YY\}/g, y.slice(2)).replace(/\{MM\}/g, String(fecha.getMonth() + 1).padStart(2, '0'))
    .replace(/\{(N{3,8})\}/g, (_, ns: string) => String(num).padStart(ns.length, '0'));
}
/** Largo del expediente como lo mide guardar_hc (máximo 20). */
export const largoExpediente = (fmt: string) => fmt.replace(/\{(N{3,8})\}/g, '$1').replace(/\{YYYY\}/g, '2026').replace(/\{YY\}/g, '26').replace(/\{MM\}/g, '01').length;

/** neFrasesDeTexto / neFrasesATexto: «Etiqueta | texto», una por línea, máximo 20. */
export function frasesDeTexto(txt: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const l0 of txt.split(/\r\n|\r|\n/)) {
    const l = l0.replace(/<[^>]*>/g, '').trim();
    if (!l) continue;
    const i = l.indexOf('|');
    let e = i >= 0 ? l.slice(0, i).trim() : '', t = i >= 0 ? l.slice(i + 1).trim() : l;
    if (!t) continue;
    if (!e) e = t.length > 22 ? `${t.slice(0, 21)}…` : t;
    out[e.slice(0, 40)] = t.slice(0, 500);
    if (Object.keys(out).length >= 20) break;
  }
  return out;
}
export const frasesATexto = (f: Record<string, string>) => Object.entries(f).map(([e, t]) => `${e} | ${t}`).join('\n');
