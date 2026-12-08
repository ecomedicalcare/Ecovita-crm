import { cedulaValida } from './pacientes-form.js';

/**
 * Finanzas · fin-3 (docs/plan-finanzas.md): Maestros › Contactos. Un solo maestro de clientes y proveedores (el de
 * Inventario, ampliado) con el RNC o la cédula validados por su dígito verificador, como lo hace la DGII.
 */
export type TipoContacto = 'cliente' | 'proveedor' | 'ambos';
export type VistaContactos = 'todos' | 'clientes' | 'proveedores' | 'inactivos';
export const VISTAS_CONTACTOS: [VistaContactos, string, string][] = [['todos', 'Todos', 'contact'], ['clientes', 'Clientes', 'user-check'], ['proveedores', 'Proveedores', 'truck'], ['inactivos', 'Inactivos', 'archive']];

export interface Contacto {
  id: number; tipo: TipoContacto; persona: 'fisica' | 'juridica'; nombre: string; nombre_comercial: string; rnc: string; telefono: string; correo: string; direccion: string;
  persona_contacto: string; dias_credito: number; limite_credito: number; tipo_ncf: string; moneda: string; notas: string; activo: boolean;
  paciente_id: number | null; empresa_id: number | null; vinculo: string; articulos: number; ordenes: number;
  /** fin-13f: crédito aprobado (empresa, ARS o convenio), quién y cuándo, y su saldo vivo en facturas. */
  credito_aprobado?: boolean; credito_por?: string | null; credito_en?: string | null; saldo_vivo?: number;
}
/** Configuración › Maestros › Contactos (cfg-maestros): lo que se propone al crear y las reglas al guardar. */
export interface CfgContactos { ncf_con_rnc: string; ncf_sin_rnc: string; dias_credito: number; limite_credito: number; moneda: string; rnc_proveedor: boolean; padron: boolean; cedula_dudosa: boolean }
export interface PaginaContactos { items: Contacto[]; total: number; page: number; pages: number; vistas: Record<VistaContactos, number>; empresasSinVincular: number; cfg: CfgContactos }

const digitos = (v: string) => v.replace(/\D/g, '');

/** Dígito verificador del RNC (9 dígitos): pesos 7 9 8 6 5 4 3 2 y módulo 11, como la DGII. */
export function rncValido(v: string): boolean {
  const d = digitos(v);
  if (!/^\d{9}$/.test(d)) return false;
  const suma = [7, 9, 8, 6, 5, 4, 3, 2].reduce((a, p, i) => a + p * Number(d[i]), 0), r = suma % 11;
  const dv = r === 0 ? 2 : r === 1 ? 1 : 11 - r;
  return dv === Number(d[8]);
}
/** «Qué es» el número escrito: RNC, cédula o nada válido (con el motivo). */
export function documentoFiscal(v: string): { tipo: 'rnc' | 'cedula' | null; ok: boolean; formato: string; motivo: string } {
  const d = digitos(v);
  if (!d) return { tipo: null, ok: true, formato: '', motivo: '' };
  if (d.length === 9) return { tipo: 'rnc', ok: rncValido(d), formato: `${d.slice(0, 1)}-${d.slice(1, 3)}-${d.slice(3, 8)}-${d.slice(8)}`, motivo: rncValido(d) ? '' : 'El dígito verificador del RNC no coincide' };
  if (d.length === 11) return { tipo: 'cedula', ok: cedulaValida(d) === true, formato: `${d.slice(0, 3)}-${d.slice(3, 10)}-${d.slice(10)}`, motivo: cedulaValida(d) === true ? '' : 'El dígito verificador de la cédula no coincide' };
  return { tipo: null, ok: false, formato: d, motivo: 'Un RNC tiene 9 dígitos y una cédula 11' };
}
