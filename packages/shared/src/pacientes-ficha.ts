/**
 * Ficha del paciente = pacientes.php?modo=ver: cabecera, revisión de datos y las pestañas Resumen,
 * Línea de vida, Citas, Historia clínica, Evaluaciones, Notas de evolución, Certificados, Indicaciones, PACS Imágenes,
 * Facturación y Documentos legales. Las pestañas con permiso propio no se envían si no se tiene.
 */
export interface FichaPaciente {
  id: number;
  codigo: string | null;
  nombre: string;
  apellido: string;
  sexo: string | null;
  fechaNacimiento: string | null;
  nacionalidad: string | null;
  cedula: string | null;
  pasaporte: string | null;
  sinDocumento: boolean;
  telefono: string | null;
  email: string | null;
  direccion: string | null;
  foto: string | null;
  empresaId: number | null;
  etiquetas: string[];
  esMenor: boolean;
  tutor: { nombre: string; parentesco: string | null; cedula: string | null; telefono: string | null } | null;
  hc: { id: number; expediente: string | null; tipoSangre: string | null; seguro: string | null; poliza: string | null; actualizada: string | null } | null;
  empresa: { nombre: string; sector: string | null } | null;
  completitud: number;
  faltan: { k: string; txt: string; peso: number }[];
}

export interface CitaFicha { id: number; estudio: string | null; fecha: string; estado: string; notas: string | null }
export interface EvalFicha { id: number; codigo: string; estado: string; fecha: string; medico: string | null }
export interface UltimaEval { fecha: string; dx: string | null; sis: number | null; dia: number | null; fc: number | null; peso: number | null; talla: number | null }
export interface VitalFicha { f: string; sis: number; dia: number; fc: number | null; peso: number | null }
export interface CertFicha { id: number; numero: string; tipo: string; estado: string; emision: string | null; vence: string | null; qr: string | null; medico: string | null;
  /** País de destino y apostilla (024): 'pendiente' = esperando el MIREX, 'listo' = ya apostillado. */
  destino?: string | null; apostilla?: 'pendiente' | 'listo' | null }
export interface RecetaFicha { id: number; numero: string; estado: string; emision: string | null }
export interface IndFicha { id: number; numero: string; estado: string; emision: string | null; impresa: number; medico: string | null; tipo: string | null }
export interface EstudioFicha { id: number; numero: string; tipo: string | null; modalidad: string | null; estado: string; urgente: boolean; solicitud: string | null; informeFinal: boolean; interpreta: string | null }
export interface FacturaFicha { id: number; numero: string | null; ncf: string | null; emision: string | null; estado: string; total: number; pagado: number; saldo: number }
export interface DocFicha { id: number; estado: string; fecha: string | null; pdf: string | null; tipo: string | null; medico: string | null }
export interface NotaFicha { id: number; codigo: string; fecha: string | null; estado: string; evaluacionId: number; evalCodigo: string | null }

export interface DatosFicha {
  paciente: FichaPaciente;
  proxima: CitaFicha | null;
  citas: CitaFicha[];
  evals: EvalFicha[];
  ultimaEval: UltimaEval | null;
  vitales: VitalFicha[];
  certs: CertFicha[];
  recetas: RecetaFicha[];
  inds: IndFicha[] | null;
  estudios: EstudioFicha[];
  facturas: FacturaFicha[];
  saldo: number;
  docs: DocFicha[] | null;
  notas: NotaFicha[] | null;
  alergias: { agente: string; severidad: string }[];
  ultimaConsulta: { motivo: string | null; dx: string | null; fecha: string } | null;
  /** Consultas cerradas de la historia clínica, para la línea de vida (fcu-1c: antes no salían). */
  consultas?: { id: number; fecha: string; motivo: string | null; dx: string | null }[];
  tratamientos: { medicamento: string; dosis: string | null; frecuencia: string | null }[];
  /** fin-13g: servicios con orden (facturados, cubiertos o por facturar) que aún no tienen su informe. */
  sin_informe?: import('./cobro-clinico.js').ServicioSinInforme[];
}
