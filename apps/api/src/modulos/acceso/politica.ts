import { cfg, cfgBool, cfgNum, cfgTexto } from './config';
import { LARGO_FRASE } from '@ecovita/shared';
import { marcaPropia } from '../marco/marcaPropia';

/**
 * Políticas de acceso = seg_politica de includes/auth_seguridad.php (Configuración › Seguridad), con los mismos
 * valores por defecto y los mismos topes. Las constantes de config.php del CRM (MAX_LOGIN_ATTEMPTS, LOGIN_TIMEOUT,
 * TRUSTED_DEVICE_DAYS) no existen aquí: se usan sus valores por defecto (5, 900, 30).
 */
export interface Politica {
  inactividadSeg: number;
  sesionMaxHoras: number;
  maxIntentos: number;
  bloqueoSeg: number;
  ipMaxIntentos: number;
  pwdMin: number;
  pwdMayus: boolean;
  pwdNum: boolean;
  pwdEspecial: boolean;
  pwdSinDatos: boolean;
  pwdVenceDias: number;
  dosFaObligatorio: 'ninguno' | 'superadmin' | 'administradores' | 'todos';
  confianzaDias: number;
  registroPublico: boolean;
  avisarRegistro: boolean;
  avisarCambios: boolean;
  resetMinutos: number;
}

export async function politica(): Promise<Politica> {
  let dosFa = await cfgTexto('seg_2fa_obligatorio', '');
  if (dosFa === '') dosFa = (await cfgBool('require_2fa_superadmin', false)) ? 'superadmin' : 'ninguno';
  return {
    inactividadSeg: await cfgNum('session_lifetime', 3600, 300, 86400),
    sesionMaxHoras: await cfgNum('seg_sesion_max_horas', 12, 0, 72),
    maxIntentos: await cfgNum('max_login_attempts', 5, 3, 20),
    bloqueoSeg: await cfgNum('login_timeout', 900, 60, 86400),
    ipMaxIntentos: await cfgNum('seg_ip_max_intentos', 20, 5, 200),
    pwdMin: await cfgNum('pwd_min_length', 10, 8, 64),
    pwdMayus: await cfgBool('pwd_require_uppercase', true),
    pwdNum: await cfgBool('pwd_require_numbers', true),
    pwdEspecial: await cfgBool('pwd_require_special', false),
    pwdSinDatos: await cfgBool('seg_pwd_sin_datos', true),
    pwdVenceDias: await cfgNum('password_expiry_days', 0, 0, 365),
    dosFaObligatorio: (['ninguno', 'superadmin', 'administradores', 'todos'].includes(dosFa) ? dosFa : 'ninguno') as Politica['dosFaObligatorio'],
    confianzaDias: await cfgNum('seg_confianza_dias', 30, 0, 90),
    registroPublico: await cfgBool('seg_registro_publico', true),
    avisarRegistro: await cfgBool('seg_avisar_registro', true),
    avisarCambios: await cfgBool('seg_avisar_cambios', true),
    resetMinutos: await cfgNum('seg_reset_minutos', 30, 10, 120),
  };
}

/** ¿El rol debe tener la verificación en dos pasos? (seg_2fa_requerido) */
export function dosFaRequerido(p: Politica, rol: string): boolean {
  switch (p.dosFaObligatorio) {
    case 'todos':
      return true;
    case 'administradores':
      return rol === 'superadmin' || rol === 'admin';
    case 'superadmin':
      return rol === 'superadmin';
    default:
      return false;
  }
}

/** Requisitos de contraseña en texto (seg_password_requisitos), para el medidor de la web. */
export function requisitosPassword(p: Politica): Record<string, [string, number | boolean]> {
  const o = ` (o una frase de ${LARGO_FRASE} caracteres)`;
  const r: Record<string, [string, number | boolean]> = { min: [`Al menos ${p.pwdMin} caracteres`, p.pwdMin] };
  if (p.pwdMayus) r.mayus = [`Una letra mayúscula y una minúscula${o}`, true];
  if (p.pwdNum) r.num = [`Al menos un número${o}`, true];
  if (p.pwdEspecial) r.especial = [`Un carácter especial, como ! @ # $ %${o}`, true];
  if (p.pwdSinDatos) r.datos = ['Que no contenga tu usuario, nombre o correo', true];
  return r;
}

/**
 * Nombre de la clínica y logos para las pantallas de acceso. Los logos son los de la
 * marca propia de la empresa (Configuración › Logo y empresa); vacíos = la web muestra la marca Ecognia.
 */
export async function marcaAcceso() {
  const nombre = (await cfgTexto('clinic_name', 'Ecognia')) || 'Ecognia';
  const m = await marcaPropia();
  return { nombre, logo: m?.icono ?? '', logoBlanco: m?.iconoBlanco ?? '' };
}

export { cfg };
