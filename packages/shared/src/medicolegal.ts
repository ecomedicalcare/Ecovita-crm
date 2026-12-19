import type { PlantillaDoc } from './documento-bloques.js';
/** Documentos médico-legales: bandeja, detalle, PDF y verificación. */
export type EstadoDl = 'pendiente' | 'firmado' | 'revocado' | 'anulado';
export interface FilaDl {
  id: number; codigo: string; estado: string; estado_ef: EstadoDl; fecha_firma: string | null; creado: string | null; tipo_doc: string; template_id: number;
  pac_id: number; pac_completo: string; pac_cedula: string; pac_edad: number | null; pac_sexo: string; pac_email: string;
  procedimiento: string; medico_id: number; medico_nombre: string; medico_cmd: string; medico_sexo: string;
  firmado_como: string; firmante_tipo: 'paciente' | 'representante'; firmante_nombre: string; firmante_parentesco: string;
  tiene_testigo: boolean; modo_firma: string; lectura_seg: number | null; revocado_at: string | null; ip: string;
}
export interface PaginaDl {
  documentos: FilaDl[]; total: number; page: number; pages: number; per: number; desde_n: number; hasta_n: number;
  conteo: Record<'todos' | EstadoDl, number>;
}
export interface StatsDl {
  periodo: string; estados: Record<EstadoDl, number>; total: number;
  kpi: { hoy: number; ayer: number; mes: number; mes_ant: number; con_proc: number; mes_ant_fecha: number };
  pend_viejo: string | null; lectura_prom: number | null; lectura_n: number; representante_mes: number; plantillas: number; spark: number[];
  serie: { labels: string[]; firmado: number[]; pendiente: number[]; anulado: number[]; revocado: number[] };
  por_tipo: { nombre: string; c: number }[]; por_proc: { nombre: string; c: number }[]; por_medico: { nombre: string; c: number }[];
}
export interface PlantillaDlCorta { id: number; nombre: string; slug: string; desc: string; claves: string; lectura: boolean; puntos: number }
export interface OpcionesDlBandeja {
  perm: { crear: boolean; eliminar: boolean; plantillas: boolean };
  plantillas: PlantillaDlCorta[]; plantillasFiltro: { id: number; nombre: string }[];
  procedimientos: { id: number; nombre: string }[]; procUsados: string[]; medicos: { id: number; nombre: string; sexo: string }[];
  pendDias: number;
}
export interface PacienteDl { id: number; nombre_completo: string; cedula: string; edad: number | null; sexo: string; docs: number }
export interface EventoDl { tipo: string; detalle: string; fecha: string | null; usuario: string }
export interface DetalleDl extends FilaDl {
  eventos: EventoDl[]; integro: boolean | null; hash: string; huella: string; verificar_url: string; firmante_cedula: string;
  testigo_nombre: string; testigo_cedula: string; puntos_ok: string[]; puntos_total: number; revocado_motivo: string;
  anulado_motivo: string; anulado_at: string | null; evaluacion_id: number; extracto: string; firma_pac: string; firma_tes: string;
  clinica: string; director: { nombre: string; cargo: string; cmd: string };
}
/** Todo lo que el navegador necesita para armar el PDF con el diseño de mPDF. */
export interface PdfDl {
  id: number; codigo: string; huella: string; hash: string; verificar_url: string; estado: EstadoDl; tipo_doc: string; descripcion: string;
  fecha: string; snapshot: string; procedimiento: string; ip: string; modo_firma: string; lectura_seg: number;
  paciente: { nombre: string; cedula: string; edad: number | null; sexo: string; fnac: string | null };
  firmado_como: string; firma_pac: string; firmante: { tipo: string; nombre: string; cedula: string; parentesco: string };
  testigo: { nombre: string; cedula: string; firma: string } | null; puntos_ok: string[];
  medico: { nombre: string; cmd: string; especialidad: string; sexo: string; firma: string | null } | null;
  revocado: { fecha: string; motivo: string } | null; anulado_motivo: string;
  clinica: { nombre: string; comercial: string; eslogan: string; direccion: string; telefono: string; whatsapp: string; rnc: string; email: string; web: string; logo: string;
    director: { nombre: string; cargo: string; cmd: string; firma: string | null }; sello: { mostrar: boolean; mm: number; ruta: string | null } };
  cfg: { color: string; papel: 'Letter' | 'A4' | 'Legal'; qr: boolean; huella: boolean; ip: boolean; lectura: boolean; testigo: string; pie: string };
  /** doc-4b: el diseño de la hoja con el que se firmó (null = la hoja de siempre). */
  diseno?: PlantillaDoc | null;
}
export interface VerificacionDl {
  resultado: 'valido' | 'anulado' | 'revocado' | 'alterado' | 'invalido'; clinica: string;
  doc: { tipo: string; codigo: string; paciente: string; medico: string; representante: boolean; fecha: string | null;
    revocado: string | null; estado: string; sha: string } | null;
}
/** Pantalla de ver y firmar. */
export interface MedicoFirmaDl { id: number; nombre: string; cmd: string; especialidad: string; sexo: string; firma: string | null }
export interface PrepFirmaDl {
  modo: 'nuevo' | 'pendiente' | 'ver'; doc: DetalleDl | null; contenido: string; procedimiento: string; ahora: string;
  paciente: { id: number; nombre: string; pila: string; cedula: string; edad: number | null; sexo: string; fnac: string | null };
  plantilla: { id: number; nombre: string; descripcion: string; puntos: string[]; lectura: boolean };
  medico: MedicoFirmaDl | null; medicos: MedicoFirmaDl[]; evaluacion_id: number | null;
  clinica: PdfDl['clinica']; es_menor: boolean; rep_def: boolean;
  opc: { mayoria: number; rep_cedula_req: boolean; testigo: 'opcional' | 'obligatorio' | 'oculto'; medico_req: boolean; color: string; pie: string;
    k_bienvenida: string; k_despedida: string; k_voz: boolean; k_letra: number; k_lectura_min: number; k_salida_seg: number };
}
