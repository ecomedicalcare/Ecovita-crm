import type { PlantillaDoc } from './documento-bloques.js';
/**
 * PDF de la evaluación médica (evaluacion-3 parte 1, evaluacion-medica-pdf.php del CRM). El documento se arma en el
 * navegador con los datos del formulario (FormEval) y este contexto de la API: el centro, los ajustes eval_pdf_*, el
 * médico firmante con su firma y sello (incrustados, nunca la ruta: auditoría R-01), los archivos adjuntos, la fecha de
 * la evaluación y el token del QR. Así la vista previa usa lo que hay en pantalla sin guardar nada, como el CRM.
 */
export interface CentroPdfEval {
  nombre: string; comercial: string; slogan: string; direccion: string; telefono: string; whatsapp: string; rnc: string; email: string; web: string;
  logo: string | null; sello: string | null; sello_mm: number;
}
export interface MedicoPdfEval {
  id: number; titulo: string; nombre: string; especialidad: string; exequatur: string; cmd: string;
  firma: string | null; sello: string | null; sello_forma: 'circular' | 'rectangular';
}
export interface CfgPdfEval {
  confidencial: boolean; firma: boolean; sello: boolean; sello_pos: 'debajo' | 'lado';
  firma_w: number; firma_h: number; sello_mm: number; sello_w: number; sello_h: number;
}
export interface PdfCtxEval {
  /** fin-13d: la entrega está retenida por el cobro; el PDF sale como vista previa (sin firma, sello ni QR). */
  retenido?: string | null;
  centro: CentroPdfEval; cfg: CfgPdfEval; medico: MedicoPdfEval | null;
  archivos: { categoria: string; nombre: string }[];
  /** Fecha y hora de la evaluación (AAAA-MM-DD HH:MM, hora de Santo Domingo). */
  creado: string;
  /** Token del QR (solo si está firmada) y la base pública donde se valida. */
  qr: string | null;
  /** doc-4a: diseño de bloques del encabezado y el pie (null: la hoja de siempre). */
  diseno?: PlantillaDoc | null;
}

/** La página pública del QR: solo lo necesario para confirmar el documento, sin datos clínicos. */
export interface ValidarEval {
  estado: 'vigente' | 'vencida' | 'anulada' | 'sin_firmar';
  codigo: string; fecha: string; vence: string | null; dias_restantes: number | null;
  paciente: { nombre: string; doc_label: string; doc: string };
  empresa: string | null; puesto: string | null;
  medico: { nombre: string; especialidad: string; exequatur: string };
  aptitud: { valor: string; texto: string; tipo: string; revision: string | null } | null;
  centro: { nombre: string; logo: string; rnc: string; telefono: string; whatsapp: string; direccion: string };
}
