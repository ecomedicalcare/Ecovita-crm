/**
 * Facturación electrónica (fin-5b, docs/plan-finanzas.md). La clínica factura con NCF de papel (serie B) hasta que ella
 * misma configura y verifica el e-CF en Configuraciones › Finanzas › Facturación electrónica y lo activa: desde ahí cada
 * tipo pasa a su electrónico. Dos conectores: directo a la DGII (firma XML con el .p12) o un proveedor por JSON.
 */
export type ModoFacturacion = 'papel' | 'electronico';
export type ConectorEcf = 'directo' | 'proveedor';
export type AmbienteEcf = 'pruebas' | 'certificacion' | 'produccion';
export const AMBIENTES_ECF: [AmbienteEcf, string, string][] = [['pruebas', 'Pruebas (TesteCF)', 'testecf'], ['certificacion', 'Certificación (CerteCF)', 'certecf'], ['produccion', 'Producción (eCF)', 'ecf']];
/** Cada NCF de papel y su e-CF equivalente. */
export const PAPEL_A_ECF: Record<string, string> = { B01: 'E31', B02: 'E32', B03: 'E33', B04: 'E34', B11: 'E41', B13: 'E43', B14: 'E44', B15: 'E45', B16: 'E46', B17: 'E47' };
export const ecfDe = (codigo: string) => PAPEL_A_ECF[codigo.toUpperCase()] ?? codigo.toUpperCase();

export interface PasoVerificacion { clave: string; titulo: string; ok: boolean | null; detalle: string; ms: number }
export interface VerificacionEcf { id: number; fecha: string; conector: ConectorEcf; ambiente: AmbienteEcf; ok: boolean; pasos: PasoVerificacion[]; por: string }
export interface CertificadoEcf { titular: string; emisor: string; serie: string; rnc: string; desde: string; hasta: string; dias: number }
export interface EstadoEcf {
  modo: ModoFacturacion; conector: ConectorEcf; ambiente: AmbienteEcf; rnc_emisor: string; razon_social: string;
  requisitos: { autorizacion: boolean; certificado: boolean };
  certificado: CertificadoEcf | null; certificado_error: string; clave_api: boolean; cifrado_propio: boolean;
  proveedor: { nombre: string; url: string; auth: 'bearer' | 'header'; auth_header: string; ruta_prueba: string; ruta_emitir: string; ruta_estado: string };
  urls: { base: string; fc: string; estatus: string };
  secuencias: { codigo: string; disponibles: number }[];
  ultima: VerificacionEcf | null; vigente: boolean; puede_activar: boolean;
}
