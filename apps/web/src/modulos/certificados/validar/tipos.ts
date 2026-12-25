/** Respuesta de /api/publico/certificado. */
export interface CentroVal { nombre: string; logo: string; rnc: string; telefono: string; whatsapp: string; direccion: string }
export interface ValCert {
  estado: 'activo' | 'vencido' | 'anulado'; numero: string; token: string; tipo: string; idioma: string; idioma_info: { nombre: string; bandera: string };
  motivo_anulacion: string | null; fecha_anulacion: string | null; dias_restantes: number | null; dias_vigencia: number | null; pct: number;
  paciente: { nombre: string; doc_label: string; doc: string };
  medico: { nombre: string; especialidad: string | null; exequatur: string | null; cmd: string | null; firma: string | null; sello: string | null; sello_redondo: boolean };
  fecha_emision: string; fecha_vencimiento: string | null; fecha_inicio: string | null; fecha_fin: string | null;
  hash: string | null; codigo_corto: string | null; centro: CentroVal;
}
