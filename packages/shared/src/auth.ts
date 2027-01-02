import { z } from 'zod';
import type { DosPasosSesion } from './modulos-delicados.js';
import type { Permiso } from './permisos.js';

export const loginSchema = z.object({
  usuario: z.string().trim().min(1, 'Escribe tu usuario o correo').max(190),
  password: z.string().min(1, 'Escribe tu contraseña').max(200),
});
export type LoginRequest = z.infer<typeof loginSchema>;

export interface UsuarioSesion {
  id: number;
  username: string;
  email: string;
  nombreCompleto: string;
  rol: string;
  requiereCambioPassword: boolean;
  permisos: Permiso[];
  /** Pasos obligatorios antes de usar el sistema (auth_aplicar_flujos del CRM). */
  pasos: PasosObligatorios;
}

/** 1. contraseña temporal o vencida → cambiarla · 2. rol que exige 2FA y aún no la tiene → activarla. */
export interface PasosObligatorios {
  cambiarPassword: 'temporal' | 'vencida' | null;
  configurar2fa: boolean;
  /** 3. El usuario principal (dueño, no invitado) elige o crea la empresa al entrar (pedido de Carlos, 25-nov-2026). */
  elegirEmpresa?: boolean;
  /** Cómo está la sesión para los módulos delicados y, si aún no activa los dos pasos, cuántos días le quedan. */
  dosPasos?: DosPasosSesion;
}

/** La empresa que usa el sistema (los datos de Configuración › Mi empresa). */
export interface EmpresaSesion { nombre: string; nombre_comercial: string; rnc: string; direccion: string; telefono: string; correo: string; regimen: string; logo: string }

export interface LoginResponse {
  accessToken: string;
  /** Segundos hasta que vence el access token. */
  expiraEn: number;
  usuario: UsuarioSesion;
}

/** Respuesta cuando la cuenta tiene 2FA: no se entregan tokens hasta verificar el código. */
export interface Login2faPendiente {
  requiere2fa: true;
}

/** Claims del access token (JWT). */
export interface AccessClaims {
  sub: string;
  rol: string;
  permisos: Permiso[];
  /** Debe cambiar la contraseña (temporal o vencida). */
  cpw?: boolean;
  /** Debe activar la verificación en dos pasos. */
  f2fa?: boolean;
  /** Familia de la sesión (este dispositivo): para cerrar «las otras» sin cerrar esta. */
  fam?: string;
}
