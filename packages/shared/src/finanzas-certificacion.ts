/**
 * Certificación e-CF (fin-6): los 12 pasos del proceso de la DGII para ser emisor electrónico (software propio), con su
 * avance. «auto» = el sistema lo comprueba con sus datos; «manual» = se hace en la Oficina Virtual de la DGII y se marca
 * aquí (con nota, fecha y número de solicitud); «mixto» = el sistema muestra lo que ya hay y la persona lo da por listo.
 */
export type EstadoPasoCert = 'pendiente' | 'en_curso' | 'listo';
export type ModoPasoCert = 'auto' | 'manual' | 'mixto';
export interface DefPasoCert { clave: string; titulo: string; desc: string; modo: ModoPasoCert; que_hacer: string[] }
export const PASOS_CERT: DefPasoCert[] = [
  { clave: 'requisitos', titulo: 'Requisitos previos', desc: 'RNC activo, acceso a la Oficina Virtual y obligaciones al día', modo: 'mixto',
    que_hacer: ['RNC activo y correcto en Configuraciones › Mi empresa.', 'Usuario y clave de la Oficina Virtual (OFV) de la DGII.', 'Estar al día con declaraciones y pagos.'] },
  { clave: 'certificado', titulo: 'Certificado digital', desc: 'Certificado para procedimientos tributarios, vigente', modo: 'auto',
    que_hacer: ['Comprar el certificado digital de una entidad autorizada por el INDOTEL, a nombre de quien firma por la empresa.', 'Subirlo en Configuraciones › Finanzas › Facturación electrónica (paso 3).'] },
  { clave: 'postulacion', titulo: 'Postulación DGII', desc: 'Solicitud para ser emisor electrónico en la OFV', modo: 'manual',
    que_hacer: ['En la OFV: Facturación electrónica › Solicitud de autorización como emisor electrónico.', 'Elegir «software propio» e indicar el nombre del sistema.', 'Anotar aquí el número y la fecha de la solicitud.'] },
  { clave: 'pruebas_datos', titulo: 'Pruebas de datos e-CF', desc: 'El set de pruebas aceptado en el ambiente de Certificación', modo: 'mixto',
    que_hacer: ['Poner el ambiente en «Certificación (CerteCF)» y probar la conexión.', 'Emitir los e-CF del set de pruebas que entrega la DGII (cada tipo pedido).', 'Todos deben quedar «Aceptado»; el avance de abajo se cuenta solo.'] },
  { clave: 'aprobacion_comercial', titulo: 'Pruebas aprobación comercial', desc: 'Aprobaciones comerciales (ACECF) de los e-CF recibidos', modo: 'manual',
    que_hacer: ['Responder con aprobación o rechazo comercial los e-CF que la DGII envía como comprador.', 'Marcar listo cuando la OFV lo muestre aprobado.'] },
  { clave: 'simulacion', titulo: 'Pruebas de simulación', desc: 'Facturar como en la operación real, en Certificación', modo: 'mixto',
    que_hacer: ['Emitir facturas reales de ejemplo (consumo, crédito fiscal y las que use la clínica) en Certificación.', 'La DGII revisa que sean coherentes; marcar listo cuando la OFV lo apruebe.'] },
  { clave: 'representacion', titulo: 'Representación impresa (PDF)', desc: 'Subir a la OFV un PDF de muestra de cada tipo', modo: 'manual',
    que_hacer: ['Abrir el PDF de una factura de cada tipo emitida en Certificación (Ventas › la factura › PDF › Guardar como PDF).', 'Subirlos en la OFV en la etapa «Representación impresa».'] },
  { clave: 'validacion_rep', titulo: 'Validación rep. impresa', desc: 'La DGII revisa y aprueba los PDF', modo: 'manual',
    que_hacer: ['Esperar la revisión de la DGII; si pide cambios, ajustar el PDF en Configuraciones › Finanzas › Facturación.'] },
  { clave: 'urls_recepcion', titulo: 'URLs y pruebas de recepción', desc: 'Las direcciones donde otros emisores te envían e-CF', modo: 'mixto',
    que_hacer: ['Registrar en la OFV las URLs de recepción, aprobación comercial y autenticación que se muestran abajo.', 'La DGII envía e-CF de prueba y espera el acuse de recibo.'] },
  { clave: 'urls_produccion', titulo: 'URLs producción', desc: 'Registrar las URLs del ambiente de producción', modo: 'manual',
    que_hacer: ['Registrar en la OFV las mismas URLs para Producción (el dominio público del sistema).'] },
  { clave: 'declaracion', titulo: 'Declaración jurada', desc: 'Firmar en la OFV la declaración de cumplimiento', modo: 'manual',
    que_hacer: ['Firmar la declaración jurada en la OFV con el certificado digital.'] },
  { clave: 'completada', titulo: 'Certificación completada', desc: 'La DGII autoriza como emisor electrónico', modo: 'mixto',
    que_hacer: ['Con la autorización de la DGII, pasar el ambiente a Producción, probar la conexión y empezar a facturar e-CF.'] },
];
export interface PasoCert extends DefPasoCert {
  n: number; estado: EstadoPasoCert; auto: { ok: boolean | null; detalle: string } | null;
  nota: string; referencia: string; fecha: string | null; por: string; actualizado: string | null;
}
export interface ConteoCert { tipo: string; aceptados: number; rechazados: number; otros: number }
export interface Certificacion {
  pasos: PasoCert[]; progreso: number; ambiente: 'pruebas' | 'certificacion' | 'produccion'; modo: 'papel' | 'electronico';
  conteo: ConteoCert[]; urls: { recepcion: string; aprobacion: string; autenticacion: string }; puede: boolean;
}
