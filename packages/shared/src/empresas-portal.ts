import { z } from 'zod';
import { filaNominaSchema, type EstadoEmpleado, type KpiEmpleados } from './empresas-empleados.js';
import type { CotizacionEmpresa } from './empresas-finanzas.js';
import type { FacturaEmpresa, KpiDinero } from './empresas-cobros.js';
import type { AptitudDet } from './evaluacion-aptitud.js';
import type { MotivoEval } from './evaluacion-campos.js';
import type { PdfCtxEval } from './evaluacion-pdf.js';

/**
 * Portal de la empresa (empresas-7, plan-empresas §10). Decisiones de Carlos (9-dic-2026):
 * · RR. HH. entra con un enlace de un solo uso a su correo (sin contraseña); la sesión dura 12 horas. Las cuentas del
 *   portal son aparte de los usuarios del CRM y se crean desde la ficha de la empresa.
 * · La empresa ve su nómina con el estado de cada empleado, aptitud y restricciones (nunca datos clínicos, §9), los
 *   certificados de aptitud, cotizaciones (y las acepta), facturas y saldo.
 * · La nómina que sube queda «recibida»: la clínica la revisa y la aplica o la descarta.
 */

/** Cuenta del portal, vista desde la ficha de la empresa. */
export interface PortalUsuario { id: number; nombre: string; correo: string; activo: boolean; ultimo_acceso: string | null; creado_en: string }
export const portalUsuarioSchema = z.object({
  nombre: z.string().trim().min(2, 'Escribe el nombre de la persona.').max(120),
  correo: z.string().trim().toLowerCase().email('Escribe un correo válido.').max(200),
});
export type DatosPortalUsuario = z.infer<typeof portalUsuarioSchema>;

/** Pedir el enlace de entrada: la respuesta es siempre la misma (no revela si el correo tiene cuenta). */
export const portalEntrarSchema = z.object({ correo: z.string().trim().toLowerCase().max(200) });
export const portalCanjearSchema = z.object({ token: z.string().trim().regex(/^[a-f0-9]{64}$/, 'El enlace no es válido.') });

/** Lo que el portal sabe de quien entró. */
export interface PortalYo {
  usuario: { nombre: string; correo: string };
  empresa: { id: number; nombre: string };
  clinica: { nombre: string; telefono: string; correo: string };
  vence: string;
}

/** Un empleado en el portal: estado, aptitud, restricciones y vigencia. Sin ningún dato clínico. */
export interface PortalEmpleado {
  id: number; nombre: string; documento: string; cargo: string; area: string; activo: boolean;
  estado: EstadoEmpleado; aptitud: string | null; restricciones: string; ultima: string | null; vence: string | null;
  /** Evaluación finalizada con certificado de aptitud para descargar (null si no hay o si la entrega está retenida). */
  certificado: number | null;
}
export interface PortalEmpleados {
  filas: PortalEmpleado[]; total: number; porPagina: number; areas: string[];
  kpi: Pick<KpiEmpleados, 'registrados' | 'cobertura' | 'aptos' | 'restricciones' | 'no_aptos' | 'pendientes' | 'vencidos' | 'por_vencer_30' | 'por_estado'>;
}

/** Documentos de dinero de la empresa, sin borradores. */
export type PortalCotizacion = Omit<CotizacionEmpresa, 'lineas'>;
export type PortalFactura = Omit<FacturaEmpresa, 'empleados'> & { token: string };
export interface PortalDinero {
  cotizaciones: PortalCotizacion[]; facturas: PortalFactura[];
  saldo: Pick<KpiDinero, 'por_cobrar' | 'tramos'>;
}

/** La nómina que sube la empresa (las filas se leen del Excel en el navegador). */
export const nominaPortalSchema = z.object({
  archivo: z.string().max(200).default(''),
  filas: z.array(filaNominaSchema).min(1, 'El archivo no trae empleados.').max(3000, 'Máximo 3000 empleados por archivo.'),
});
export const ESTADOS_NOMINA_RECIBIDA = [['recibida', 'Por revisar', 'aviso'], ['aplicada', 'Aplicada', 'ok'], ['descartada', 'Descartada', 'neutro']] as const;
export type EstadoNominaRecibida = (typeof ESTADOS_NOMINA_RECIBIDA)[number][0];
export interface NominaRecibida {
  id: number; archivo: string; total: number; estado: EstadoNominaRecibida; fecha: string; por: string;
  revisado: string | null; revisado_por: string;
}
/** Lo que el portal muestra de sus envíos. */
export type PortalNominaEnviada = Pick<NominaRecibida, 'id' | 'archivo' | 'total' | 'estado' | 'fecha'>;

/**
 * Lo justo para dibujar el certificado de aptitud en el navegador (documentoAptitud), sin datos clínicos: identidad,
 * puesto, aptitud, restricciones, vigencia, médico firmante y QR. Solo de evaluaciones finalizadas y no retenidas.
 */
export interface PortalCertificado {
  f: { codigo: string; estado: string; fecha_vencimiento: string | null; paciente: { nombre: string; apellido: string; cedula: string; pasaporte: string; edad: number | null } };
  v: { aptitud: string | null; aptitud_restricciones: string; lab_puesto: string; lab_departamento: string; lab_empresa_nombre: string };
  ex: { aptitud_det: AptitudDet };
  motivo: MotivoEval; dias: number; empresa: { nombre: string; nombre_comercial: string }; ctx: PdfCtxEval;
}
