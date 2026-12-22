import type { EstadoInformePacs } from './tipos.js';
import type { TextosInforme } from './informe.js';
import type { PlantillaDoc } from '../documento-bloques.js';

/**
 * Lo que necesita el PDF del informe además de lo escrito: centro, ajustes pacs_pdf_*, estudio, paciente,
 * informe y firmante con firma y sellos incrustados (nunca rutas). `qr` solo existe con el informe firmado.
 */
export type SelloTipoPacs = 'medico' | 'clinico' | 'ambos' | 'ninguno';
export interface PdfCtxPacs {
  /** fin-13d: la entrega está retenida por el cobro; el PDF sale como vista previa (sin firma, sello ni QR). */
  retenido?: string | null;
  centro: { nombre: string; comercial: string; slogan: string; direccion: string; telefono: string; whatsapp: string; rnc: string; email: string; web: string;
    logo: string | null; sello: string | null };
  cfg: { firma: boolean; sello_tipo: SelloTipoPacs; sello_mm: number; firma_w: number; firma_h: number; vigencia_meses: number };
  estudio: { id: number; numero: string; modalidad: string; tipo: string; region: string; lado: import('./lado.js').LadoPacs | null; fecha: string; prioridad: string; urgente: boolean; solicitante: string; indicacion: string };
  paciente: { nombre: string; apellido: string; doc_lbl: string; doc: string; sexo: string; edad: number | null; seguro: string };
  informe: (TextosInforme & { estado: EstadoInformePacs; version: number; firmado: string | null }) | null;
  medico: { titulo: string; nombre: string; especialidad: string; exequatur: string; cmd: string; firma: string | null; sello: string | null } | null;
  qr: string | null;
  /** map-2b: el mapa vascular vigente del estudio (su dibujo y su tabla van en la hoja, después de los hallazgos). */
  mapa?: { datos: import('./mapa-datos.js').DatosMapa } | null;
  /** pacs-m2 · F5: adendas firmadas de la versión vigente (salen debajo del informe, cada una con su fecha y su firma). */
  adendas?: { texto: string; firmado: string; medico: { titulo: string; nombre: string; exequatur: string; firma: string | null } | null }[];
  /** doc-4a: diseño de bloques del encabezado y el pie (null: la hoja de siempre). */
  diseno?: PlantillaDoc | null;
  /** pl-pacs2: diseño de la hoja de imágenes (null: la de siempre). */
  diseno_imagenes?: PlantillaDoc | null;
}
/**
 * Verificación pública del QR (qr-1): sin datos clínicos y con el paciente enmascarado. La lista de imágenes solo llega
 * con el pase del paciente (fecha de nacimiento); sin él, solo cuántas hay. «anulado»: el informe o el estudio se borró.
 */
export interface ValidarPacs {
  /**
   * pacs-m1 (PAC-3): «reemplazado» = el QR es de una versión anterior (hay una corregida, `version_actual`);
   * «en_correccion» = la versión del QR se está corrigiendo y todavía no hay otra firmada.
   */
  estado: 'vigente' | 'vencido' | 'sin_firmar' | 'anulado' | 'reemplazado' | 'en_correccion';
  version_actual?: number | null;
  numero: string; modalidad: string; tipo: string; region: string; solicitado: string; informado: string | null;
  firmado: string | null; vence: string | null; dias_restantes: number | null; pct_vigencia: number; version: number;
  paciente: { nombre: string; doc_label: string; doc: string };
  medico: { nombre: string; especialidad: string; exequatur: string; cmd: string; firma: string | null; sello: string | null };
  /** pacs-m2 · F5: adendas firmadas de esta versión (solo fecha y médico; el texto va en el PDF). */
  adendas?: { firmado: string; medico: string }[];
  imagenes: { id: number; nombre: string; collage: boolean }[]; n_imagenes: number; imagenes_expiran: string | null; imagenes_vencidas: boolean;
  /** logo: ruta del logo blanco del centro (se muestra con urlCrm). */
  centro: { nombre: string; slogan: string; logo: string | null; rnc: string; telefono: string; whatsapp: string; email: string; web: string; direccion: string };
}
