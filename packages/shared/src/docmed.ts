/**
 * Documentos médicos: Recetas y Órdenes (indicaciones.php del CRM). Un documento por tipo, con su número, su PDF y su
 * QR de validación. Ecognia los reparte en dos pantallas: Recetas (receta, general, reposo, dieta y tipos propios) y
 * Órdenes (estudios de imagen, laboratorio y referimientos).
 */
import type { PlantillaDoc } from './documento-bloques.js';
export type AmbitoDoc = 'recetas' | 'ordenes';
export interface TipoDoc {
  clave: string; label: string; corto: string; ico: string; color: string; prefijo: string; simbolo: string; titulo: string;
  ambito: AmbitoDoc; propia: boolean; emoji: string; texto: string;
}
export interface VigenciaDoc { dias: number; vence: string; restantes: number; pct: number; estado: 'vigente' | 'pronto' | 'vencida' | 'anulada' }
export interface MedDoc {
  vademecum_id?: number | null; nombre_medicamento: string; principio_activo?: string; concentracion?: string; forma_farmaceutica?: string;
  es_controlado?: boolean; dosis: string; via_administracion?: string; frecuencia: string; duracion: string; cantidad_total?: string; instrucciones_esp?: string;
}
export interface SignosDoc { peso?: string; peso_u?: 'lb' | 'kg'; talla?: string; ta?: string; fc?: string; fr?: string; temp?: string; spo2?: string }
export interface DocFila {
  id: number; numero: string; tipo: string; fecha: string; estado: string; impresa: number; vig: VigenciaDoc; diagnostico: string | null; grupo: string | null;
  paciente: { id: number; nombre: string; cedula: string; edad: number | null }; medico: string; n_meds: number; controlado: boolean; resumen: string;
  /** Último envío correcto al paciente y cuántos lleva (indicacion_envios). */
  envio?: EnvioUltimo | null;
}
export interface PacienteDocsFila {
  id: number; nombre: string; cedula: string; sexo: string | null; edad: number | null; total: number; vigentes: number; conteos: Record<string, number>;
  ultima: string; ultimo: { id: number; tipo: string; numero: string; medico: string };
}
export interface PaginaDocs<T> { items: T[]; total: number; page: number; pages: number; desde_n: number; hasta_n: number }
export interface ResumenDocs {
  mes: number; mes_por_tipo: Record<string, number>; total_por_tipo: Record<string, number>; total: number; hoy: number; semana: number; pacientes_mes: number; controlados_mes: number;
  vigencia: { vigentes: number; pronto: number; vencidas: number; anuladas: number };
  serie: { labels: string[]; series: Record<string, number[]> }; top_meds: { n: string; c: number }[];
}
export interface ExpedienteDocs {
  paciente: { id: number; nombre: string; cedula: string; sexo: string | null; edad: number | null; telefono: string; seguro: string | null; expediente: string | null };
  conteos: Record<string, number>;
  docs: (Omit<DocFila, 'paciente' | 'n_meds' | 'controlado' | 'resumen'> & { lineas: string[]; n_lineas: number; meds: { n: string; pos: string; ctrl: boolean }[] })[];
}
export interface DocEditar {
  id: number; numero: string; tipo: string; estado: string; paciente_id: number; paciente: string; cedula: string; edad: number | null;
  medico_id: number | null; medico: string; fecha_emision: string; cuerpo: string; diagnostico: string | null; signos: SignosDoc | null; medicamentos: MedDoc[]; vig: VigenciaDoc;
}
/** Lo que dice una receta u orden; se guarda entero antes de cada corrección (migración 189). */
export interface ContenidoDoc {
  paciente_id: number; paciente: string; medico_id: number | null; medico: string; fecha_emision: string; cuerpo: string; diagnostico: string | null;
  signos: SignosDoc | null; medicamentos: MedDoc[];
}
export interface VersionDoc { version: number; contenido: ContenidoDoc; corregida: string; por: string | null }
export interface OpcionesDocs {
  tipos: TipoDoc[]; medicos: { id: number; nombre: string; especialidad: string | null }[]; medicoDef: number | null; hoy: string;
  /** Médicos a nombre de los que puede emitir; null = todos (1-ene-2027). `medicos` sigue completo para los filtros. */
  firmables: number[] | null;
  perm: { crear: boolean; editar: boolean; eliminar: boolean; imprimir: boolean; restaurar: boolean };
  opc: { maxMeds: number; pideDx: boolean; alertaCtrl: boolean; instr: string; vigencia: number };
}
export interface MedVademecum {
  id: number; nombre_comercial: string; principio_activo: string | null; concentracion: string | null; forma_farmaceutica: string | null; categoria: string | null;
  dosis_usual: string | null; es_controlado: boolean; via_usual: string | null; frecuencia_usual: string | null; duracion_usual: string | null;
}
/** Todo lo que pinta el PDF: el documento, el paciente, el médico y el centro. */
export interface PdfDoc {
  id: number; numero: string; tipo: string; T: TipoDoc; estado: string; fecha_emision: string; cuerpo: string; diagnostico: string | null; signos: SignosDoc | null;
  vig: VigenciaDoc; qr: string; medicamentos: MedDoc[];
  paciente: { nombre: string; edad: number | null; sexo: string | null; cedula: string; pasaporte: string; telefono: string; ars: string; poliza: string };
  medico: { nombre: string; sexo: string; especialidad: string; subespecialidad: string; exequatur: string; cmd: string; firma: string | null; sello: string | null; sello_forma: string };
  centro: { nombre: string; especialidad: string; direccion: string; telefono: string; whatsapp: string; email: string; rnc: string; logo: string | null; sello: string | null; sello_mm: number };
  cfg: { formato: 'carta' | 'media' | 'a5'; marca_agua: boolean; marca_alpha: number; firma: boolean; sello: boolean; logo: boolean;
    firma_w: number; firma_h: number; sello_mm: number; sello_w: number; sello_h: number };
  /** doc-3: diseño de bloques con el que salió (null: la hoja de siempre). */
  diseno?: PlantillaDoc | null;
  /** Cuántas versiones anteriores tiene (solo con sesión). */
  correcciones?: number;
}
/** Validación pública del QR: lo mismo que muestra el CRM. */
export interface ValidacionDoc {
  valido: boolean; motivo: string | null; numero: string; titulo: string; color: string; simbolo: string; fecha: string; vence: string; estado: string; vig: VigenciaDoc;
  /** qr-1 (Q2): paciente enmascarado (iniciales y los últimos 4 del documento); sin contenido clínico. */
  paciente: { nombre: string; doc: string };
  /** firma / sello: solo con «Firma y sello al validar» (indicacion_validar_firma_sello) y si no está anulado. */
  medico: { nombre: string; especialidad: string; exequatur: string; firma?: string | null; sello?: string | null; sello_forma?: string };
  /** pdf: se puede descargar con el pase del paciente (vigente y no anulado). */
  centro: string; pdf: boolean;
}

/* ── Enviar al paciente ── */
export type CanalEnvio = 'email' | 'whatsapp' | 'sms';
export interface EnvioUltimo { canal: CanalEnvio; destino: string; fecha: string; n: number }
export interface EnvioHist { canal: CanalEnvio; destino: string; estado: string; detalle: string | null; creado_en: string; por: string | null }
export interface CanalesEnvio {
  email: { on: boolean; listo: boolean }; whatsapp: { on: boolean; listo: boolean; api: boolean }; sms: { on: boolean; listo: boolean };
}
export interface DatosEnvio {
  doc: { id: number; numero: string; tipo: string; titulo: string; color: string; simbolo: string; estado: string; vig: VigenciaDoc; controlado: boolean; meds: string[]; receta: boolean };
  paciente: { nombre: string; email: string; telefono: string; telefono_pac: string; menor: boolean; tutor: { nombre: string; parentesco: string | null; telefono: string } | null };
  mensajes: { asunto: string; email: string; whatsapp: string; sms: string };
  pdf_adjunto: boolean; enlace: string; validar: string; canales: CanalesEnvio; doble: boolean; historial: EnvioHist[];
}
export interface RespEnvio { ok: true; msg: string; abrir: string | null; envio: EnvioUltimo | null }

/** Recibo QR para impresora térmica. */
export interface ReciboDoc {
  numero: string; titulo: string; fecha: string; vence: string; estado: string; medico: string; codigo: string; qr: string;
  grupo: { numero: string; titulo: string }[];
  paciente: { nombre: string; doc: [string, string]; edad: number | null; menor: boolean; tutor: { nombre: string; parentesco: string | null } | null; codigo: string };
  centro: { nombre: string; especialidad: string; rnc: string; direccion: string; telefono: string; logo: string; sello: string };
  cfg: { papel: 58 | 80; titulo: string; cedula: boolean; edad: boolean; medico: boolean; docs: boolean; sello: boolean; mensaje: string; pie: string };
  usuario: string;
}

/** Lo que abre un enlace de indicaciones.php (?nueva, ?med, ?hc_consulta, ?hc). */
export interface PrellenarDocs {
  paciente: { id: number; nombre: string; cedula: string; edad: number | null } | null;
  dx: string | null;
  meds: MedVademecum[];
}
