import type { ClaveVital, EstadoNota, EvolNota, NotaFila, OrigenNota } from './notas-evolucion.js';
import type { FrasesNota } from './notas-textos.js';

/** Tipos del episodio, el formulario SOAP y la lectura de una nota (notas-2). */
export interface MedicoNota {
  id: number; titulo: string; nombre: string; especialidad: string; subespecialidad: string; exequatur: string; cmd: string; cedula: string;
}
/** El médico elegido, con su firma y su sello: se piden aparte y de uno en uno (antes venían los de todos). */
export interface MedicoFirmante extends MedicoNota { firma: string | null; sello: string | null; sello_forma: string }
/** El origen de la nota (evaluación o consulta de Historia clínica) con su paciente. */
export interface OrigenNotaInfo {
  origen: OrigenNota; id: number; codigo: string; estado: string; fecha: string; historia_id: number | null;
  paciente: { id: number; nombre: string; edad: string; sexo: string; documento: string };
}
export type VitalesValores = Partial<Record<ClaveVital, number | null>>;
export interface AdendaNota { id: number; texto: string; motivo: string; fecha: string; autor: string }
export interface NotaCompleta {
  id: number; codigo: string; estado: EstadoNota; evolucion: EvolNota | null; fecha: string; hora: string | null; proximo_control: string | null;
  subjetivo: string; objetivo: string; analisis: string; plan: string; vitales: VitalesValores; medico_firma_id: number | null;
  firmado_en: string | null; motivo_anulacion: string; redacto: string; adendas: AdendaNota[]; legacy_id: number | null;
  /** Marca del último guardado: si cambió, otra persona guardó mientras tanto. */
  version?: string;
}
export interface NotaAnterior { id: number; codigo: string; fecha: string; subjetivo: string; objetivo: string; analisis: string; plan: string; evolucion: EvolNota | null; vitales: VitalesValores }
/** Lo que necesita el formulario o la lectura (GET /api/notas/nota). */
export interface ContextoNota {
  origen: OrigenNotaInfo; nota: NotaCompleta | null; anterior: NotaAnterior | null; medicos: MedicoNota[]; medico_usuario: number | null;
  frases: FrasesNota; perm: { crear: boolean; eliminar: boolean }; origen_abierto: boolean;
}
export interface PuntoVitalNota { fecha: string; codigo: string; ta_s: number | null; ta_d: number | null; fc: number | null; spo2: number | null; temperatura: number | null; peso: number | null }
/** El episodio: origen, sus notas, resumen y tendencia (GET /api/notas/episodio). */
export interface EpisodioNotas {
  origen: OrigenNotaInfo; notas: NotaFila[]; resumen: { total: number; firmadas: number; borradores: number; ultima: string | null };
  tendencia: PuntoVitalNota[]; perm: { crear: boolean; eliminar: boolean }; origen_abierto: boolean;
}
export interface GuardarNota {
  id: number; origen: OrigenNota; origen_id: number; fecha: string; hora: string; evolucion: EvolNota | ''; proximo_control: string;
  subjetivo: string; objetivo: string; analisis: string; plan: string; vitales: VitalesValores; medico_firma_id: number; version?: string;
}
export interface RespGuardarNota { id: number; codigo: string; guardado: string; version: string; msg: string }

/** Datos del PDF de una nota: la nota, el paciente, el origen, los estudios y el médico firmante. */
export interface DocNota {
  nota: NotaCompleta & { origen: OrigenNota; origen_codigo: string };
  paciente: { nombre: string; apellido: string; edad: string; sexo: string; documento: string; nacimiento: string | null; telefono: string; direccion: string };
  estudios: { categoria: string; nombre: string }[];
  medico: { titulo: string; nombre: string; especialidad: string; exequatur: string; cmd: string; cedula: string; firma: string | null; sello: string | null; sello_forma: string } | null;
  /** fin-13d (D7): la entrega de la orden de su evaluación o consulta está retenida; el PDF sale sin firma ni sello. */
  retenido?: string | null;
  /** fcu-6: token del QR de validación (/validar/NE-…); solo en la nota firmada y no retenida. */
  qr?: string | null;
}
/** Lo común a todas las notas del pedido (centro y ajustes del PDF). */
export interface PdfNotas {
  docs: DocNota[];
  centro: { nombre: string; comercial: string; slogan: string; direccion: string; telefono: string; whatsapp: string; rnc: string; email: string; web: string; logo: string | null; sello: string | null; sello_mm: number };
  cfg: { firma: boolean; sello: boolean; sello_pos: 'debajo' | 'lado'; firma_w: number; firma_h: number; sello_mm: number; sello_w: number; sello_h: number };
}

/** fcu-6: validación pública del QR de una nota (/validar/NE-…). Sin datos clínicos: estado, fechas, paciente enmascarado y médico. */
export interface ValidarNota {
  estado: 'firmada' | 'anulada' | 'sin_firmar';
  codigo: string; fecha: string; firmado: string | null;
  paciente: { nombre: string; doc_label: string; doc: string };
  medico: { nombre: string; especialidad: string; exequatur: string };
  centro: { nombre: string; logo: string; rnc: string; telefono: string; whatsapp: string; direccion: string };
}
