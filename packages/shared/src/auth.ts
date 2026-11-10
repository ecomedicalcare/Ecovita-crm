import { z } from 'zod';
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
}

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
  cpw?: boolean;
}
