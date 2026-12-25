/** Certificados médicos: lista, detalle, emisión y PDF. */
import type { ApostillaCert } from './certificados-apostilla.js';
export type TipoCert = 'escolar' | 'academico' | 'laboral' | 'viaje' | 'aptitud_fisica' | 'buena_salud' | TipoDeConsulta;
/** con-4: solo los emite el médico desde su consulta (Consultorio) y van incluidos en ella. */
export type TipoDeConsulta = 'licencia' | 'asistencia';
export const esDeConsulta = (t: unknown): t is TipoDeConsulta => t === 'licencia' || t === 'asistencia';
/** ¿Queda en el texto un dato de la plantilla sin llenar, como «[REPOSO_DIAS]»? */
export const textoPendiente = (t: string) => /\[[A-ZÁÉÍÓÚÑ_]{2,}\]/.test(t.replace('[NO_PAC_TABLE]', ''));
/** «borrador» (fin-13d, D6): creado con fin-13 y todavía sin emitir (sin número, QR ni fecha de emisión). */
export type EstadoCert = 'borrador' | 'activo' | 'por_vencer' | 'vencido' | 'anulado';
/** 'es' y 'en' son fijos; los demás (fr, pt…) se crean en Plantillas → Idiomas (documentos.certificado_idiomas). */
export type IdiomaCert = string;
/** Todo lo que el PDF necesita en un idioma creado por el usuario (traducido con Google al crearlo y editable). */
export interface TextosIdiomaCert {
  etiquetas: Record<string, string>; frases: Record<string, string>; nacionalidad: Record<string, string>; especialidad: Record<string, string>;
}
export interface IdiomaInfoCert {
  codigo: string; nombre: string; nombre_es: string; bandera: string; fijo: boolean; textos: TextosIdiomaCert | null; certificados?: number;
}

export interface CertFila {
  /** fin-13g: el cobro de su orden (null sin orden, de antes de fin-13 o con fin-13 apagado). */
  cobro?: import('./cobro-clinico.js').CobroFila | null;
  id: number; numero: string; tipo: TipoCert; estado: string; efectivo: EstadoCert; idioma: IdiomaCert; empresa_id: number | null;
  fecha_emision: string; apto: boolean; qr_token: string; fecha_vencimiento: string | null; dias_vigencia: number | null; dias_restantes: number | null;
  paciente: { id: number; nombre: string; apellido: string; sexo: string | null; documento: string; edad: number | null; foto: string | null };
  medico: string; renovable: boolean;
  /** País de destino y apostilla (024): pedida al emitir y si ya se subió el documento apostillado. */
  destino: string | null; apostillar: boolean; apostillado: boolean;
}
export interface PaginaCert { items: CertFila[]; total: number; page: number; pages: number; desde_n: number; hasta_n: number; tabs: Record<string, number> }
export interface PulsoCert {
  total: number; mes: number; mes_ant: number; hoy: number; ult30: number;
  vig: { vigente: number; por_vencer: number; vencido: number; anulado: number };
  por_tipo: Record<string, number>;
  /** Apostillas: pedidas, esperando el MIREX, ya apostilladas y las del mes; destinos más frecuentes del mes. */
  apostilla: { pedidas: number; pendientes: number; apostillados: number; mes: number };
  destinos: { pais: string; n: number }[];
}
export interface OpcionesCert {
  perm: { crear: boolean; editar: boolean; anular: boolean; eliminar: boolean; papelera: boolean };
  vigDefecto: number; diasPorVencer: number;
  plantillas: Record<IdiomaCert, Partial<Record<TipoCert, string>>>;
  /** Español, Inglés y los creados por el usuario (con sus textos para el PDF). */
  idiomas: IdiomaInfoCert[];
  empresas: { id: number; nombre: string }[];
  medicos: { id: number; nombre: string; apellido: string; sexo: string | null }[];
  /** Médico del usuario que entra (para abrir el modal con él puesto). */
  medicoPropio: MedicoCert | null;
}
export interface MedicoCert {
  id: number; nombre: string; apellido: string; sexo: string; especialidad: string; subespecialidad: string; exequatur: string; cmd: string; cedula: string;
}
export interface PacienteCert {
  id: number; nombre: string; apellido: string; cedula: string | null; pasaporte: string | null; sexo: string | null; nacionalidad: string | null; edad: number | null;
}
/** Todo lo del certificado para el detalle y el modal de edición. */
export interface CertDetalle {
  id: number; numero: string; tipo: TipoCert; estado: string; efectivo: EstadoCert; idioma: IdiomaCert; apto: boolean; justificacion_no_apto: string | null;
  fecha_emision: string; fecha_vencimiento: string | null; dias_vigencia: number | null; dias_restantes: number | null; renovable: boolean;
  diagnostico: string | null; reposo_dias: number | null; fecha_inicio: string | null; fecha_fin: string | null; observaciones: string | null;
  texto_personalizado: string | null; motivo_anulacion: string | null; fecha_anulacion: string | null;
  qr_token: string; codigo_corto: string | null; pdf_hash: string | null; pdf_generado_en: string | null;
  sv: { ta_s: number | null; ta_d: number | null; fc: number | null; resp: number | null; peso: number | null; peso_unidad: 'kg' | 'lbs'; talla: number | null; incluir: boolean };
  paciente: PacienteCert & { email: string | null; telefono: string | null; fecha_nacimiento: string | null };
  medico: MedicoCert | null; cofirmante: { id: number; nombre: string; sexo: string } | null;
  empresa: { id: number; nombre: string } | null; evaluacion_id: number | null; evaluacion_vinculada: boolean; renovado_de_id: number | null;
  destino: string | null; apostilla: ApostillaCert;
  /** Licencia y constancia de asistencia: consulta de la que salen, a quién van y horas 'HH:MM'. */
  consulta_id: number | null; dirigido_a: string | null; hora_llegada: string | null; hora_salida: string | null;
  /** Firma y sello del médico en el PDF de este certificado (lo efectivo) y si vienen de Configuraciones o de un cambio propio. */
  pdf: { firma: boolean; sello: boolean; propio: boolean; hay_firma: boolean; hay_sello: boolean };
  actividad: CertActividad[];
}
export type CertActividad =
  | { t: 'env'; fecha: string; canal: 'correo' | 'whatsapp'; destino: string; ok: boolean; detalle: string | null; usuario: string }
  | { t: 'hist'; fecha: string; campo: string; antes: string; despues: string; usuario: string };

/** Datos del PDF (motor mPDF). El diseño lo pinta la web con el MISMO HTML/CSS. */
export interface PdfCert {
  /** fin-13d: borrador o entrega retenida por el cobro; el PDF sale como vista previa (sin firma, sello ni QR). */
  retenido?: string | null;
  id: number; numero: string; tipo: TipoCert; estado: string; idioma: IdiomaCert; fecha_emision: string; fecha_vencimiento: string | null;
  fecha_anulacion: string | null; motivo_anulacion: string | null; texto_personalizado: string; observaciones: string | null; diagnostico: string | null;
  reposo_dias: number | null; fecha_inicio: string | null; fecha_fin: string | null; qr_token: string; codigo_corto: string | null;
  dirigido_a?: string | null;
  sv: PdfCertSv;
  paciente: { nombre: string; apellido: string; cedula: string | null; pasaporte: string | null; sexo: string | null; nacionalidad: string | null; edad: number | null; fecha_nacimiento: string | null };
  medico: MedicoCert & { firma: string | null; sello: string | null; sello_forma: string };
  cofirmante: (Omit<MedicoCert, 'subespecialidad' | 'cedula'> & { firma: string | null; sello: string | null }) | null;
  empresa: { nombre: string; nombre_comercial: string | null; logo: string | null } | null;
  centro: { nombre: string; rnc: string; telefono: string; whatsapp: string; direccion: string; logo: string | null; logo_mostrar: boolean; logo_mm: number; sello: string | null; sello_mm: number };
  /** Textos del idioma cuando no es es/en. */
  trad: TextosIdiomaCert | null;
  cfg: { firma: boolean; sello_medico: boolean; qr: boolean; legal: string; pie: string; firma_w: number; firma_h: number; sello_mm: number; sello_w: number; sello_h: number };
  /** doc-2 (F3): el diseño de bloques con el que salió; null = el certificado de siempre. */
  diseno?: import('./documento-bloques.js').PlantillaDoc | null;
}
export interface PdfCertSv { incluir: boolean; ta_s: number | null; ta_d: number | null; fc: number | null; resp: number | null; peso: number | null; peso_unidad: 'kg' | 'lbs'; talla: number | null }
