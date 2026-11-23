import { z } from 'zod';
import { filtrosPacientesSchema } from './pacientes.js';

/**
 * Documentos para imprimir o descargar desde Pacientes (pacientes-4):
 * · carnet con QR (pacientes-carnet.php), uno o varios a la vez;
 * · ZIP con la historia clínica en PDF (pacientes-pdf-masivo.php), con el mismo contenido que el PDF de la HC
 *   (hc-exportar-pdf.php): solo consultas cerradas, sin borradas y sin notas privadas.
 */
export const MAX_IMPRESION = 100;

/** Datos del centro para el membrete, el carnet y el pie de los documentos (configuracion_clinica). */
export interface CentroDoc {
  nombre: string;
  especialidad: string;
  direccion: string;
  telefono: string;
  whatsapp: string;
  web: string;
  email: string;
  rnc: string;
  /** Ruta del logo en el CRM (para <img>; se muestra con urlCrm). */
  logo: string;
  logoBlanco: string;
  /** El mismo logo como data URL, para incrustarlo en el PDF (null si no se pudo leer). */
  logoData: string | null;
  /** Marca de agua con el logo (hc_pdf_membrete) y nota de confidencialidad del pie (hc_texto_pie_pdf). */
  marcaAgua: boolean;
  notaPie: string;
}

export interface CarnetPaciente {
  id: number;
  codigo: string | null;
  nombre: string;
  apellido: string;
  sexo: string | null;
  fechaNacimiento: string | null;
  edadTxt: string;
  cedula: string | null;
  pasaporte: string | null;
  telefono: string | null;
  foto: string | null;
  tipoSangre: string | null;
  seguro: string | null;
  expediente: string | null;
  esMenor: boolean;
  tutorNombre: string | null;
  tutorParentesco: string | null;
  tutorTelefono: string | null;
  etiquetas: string[];
}
export interface RespuestaCarnets {
  centro: CentroDoc;
  pacientes: CarnetPaciente[];
}

export const idsImpresionSchema = z
  .string()
  .default('')
  .transform((s) => [...new Set(s.split(',').map((x) => Number.parseInt(x.trim(), 10)).filter((n) => n > 0))].slice(0, MAX_IMPRESION));

/** Pedido del ZIP: los seleccionados (ids) o el filtro actual de la lista (los que tienen HC, hasta 100). */
export const hcMasivoSchema = z.object({
  ids: z.array(z.number().int().positive()).max(MAX_IMPRESION).default([]),
  filtros: filtrosPacientesSchema.partial().nullable().default(null),
});
export type PedidoHcMasivo = z.input<typeof hcMasivoSchema>;

export interface SignoHc { etq: string; valor: string; unidad: string; alto: boolean }
export interface MedHc { medicamento: string; indicaciones: string; dosis: string; via: string; frecuencia: string; duracion: string; desde: string | null }
export interface ConsultaHc {
  id: number;
  fecha: string | null;
  tipo: string;
  medico: string;
  especialidad: string;
  motivo: string;
  enfermedad: string;
  tiempoEvolucion: string;
  revisionSistemas: string;
  signos: SignoHc[];
  examenFisico: string;
  examenSistemas: [string, string][];
  dx: { cie: string; nombre: string; tipo: string; otros: { cie: string; nombre: string }[] } | null;
  plan: string;
  medicamentos: MedHc[];
  indicaciones: string;
  proximoControl: string | null;
  adendas: { texto: string; autor: string; fecha: string | null }[];
}
export interface HcExpediente {
  pacienteId: number;
  hcId: number;
  expediente: string;
  nombre: string;
  sexo: string;
  edadTxt: string;
  fechaNacimiento: string | null;
  documento: string;
  telefono: string;
  tipoSangre: string;
  aseguradora: string;
  ocupacion: string;
  contacto: string;
  alergias: { agente: string; severidad: string; reaccion: string }[];
  niegaAlergias: boolean;
  condiciones: string[];
  antecedentes: [string, string][];
  medicacion: MedHc[];
  vacunas: { vacuna: string; dosis: string; fecha: string | null; refuerzo: string | null }[];
  consultas: ConsultaHc[];
}
export interface RespuestaHcMasivo {
  centro: CentroDoc;
  usuario: string;
  expedientes: HcExpediente[];
  /** Pedidos sin historia clínica: no van en el ZIP, salen en el manifiesto. */
  sinHc: { id: number; nombre: string }[];
}

/** Firma y sello del médico al pie del PDF de UNA consulta (hc-exportar-pdf.php, hc_pdf_firma_digital). */
export interface FirmaConsultaHc { firma: string | null; sello: string | null; medico: string; exequatur: string }
