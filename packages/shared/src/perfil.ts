import { z } from 'zod';
import type { LoginResponse } from './auth.js';

/** Mi perfil (perfil.php): lo que la pantalla necesita de la cuenta. */
export interface UsuarioPerfil {
  id: number;
  username: string;
  nombre: string;
  email: string;
  telefono: string;
  rol: string;
  foto: string;
  activo: boolean;
  creado: string | null;
  ultimoAcceso: string | null;
  ipUltimoAcceso: string | null;
  /** Cuenta de Google vinculada («Continuar con Google»). */
  google: boolean;
}

export interface SeguridadPerfil {
  dosPasos: boolean;
  /** La política exige la verificación en dos pasos para este rol. */
  exigido: boolean;
  /** Códigos de respaldo que quedan (de 10). */
  respaldo: number;
  pwdCambio: string | null;
  pwdDias: number;
  /** Días tras los que la contraseña «conviene renovarla» (pwd_vence_dias o 180). */
  pwdLimite: number;
  /** Vence cada N días (0 = no vence). */
  pwdVenceDias: number;
  fallos7d: number;
  bloqueada: boolean;
  sesiones: number;
  requiereCambio: boolean;
}

export interface DatosPerfil {
  usuario: UsuarioPerfil;
  stats: { acciones: number; hoy: number; sesiones: number };
  seguridad: SeguridadPerfil;
  /** Requisitos de contraseña de Configuraciones › Seguridad (para el medidor). */
  requisitos: Record<string, [string, number | boolean]>;
}

export const datosPerfilSchema = z.object({
  nombre: z.string().trim().min(1, 'El nombre completo es obligatorio (máx. 120 caracteres).').max(120, 'El nombre completo es obligatorio (máx. 120 caracteres).'),
  email: z.string().trim().toLowerCase().email('Introduce un correo válido.').max(190, 'Introduce un correo válido.'),
  telefono: z.string().trim().max(20, 'El teléfono admite hasta 20 caracteres.').default(''),
  passwordActual: z.string().max(200).optional(),
});
export type DatosPerfilEntrada = z.infer<typeof datosPerfilSchema>;

/** Resultado de una acción del perfil. `ir` = la cuenta se bloqueó por fallos: hay que salir al login. */
export type RespuestaPerfil =
  | { success: true; mensaje: string; codigos?: string[]; sesion?: LoginResponse }
  | { success: false; error: string; ir?: string };

/** Paso 1 de la verificación en dos pasos: secreto nuevo (el QR se dibuja en el navegador). */
export interface Inicio2fa {
  success: true;
  secreto: string;
  uri: string;
  /** Token firmado que guarda el secreto pendiente (10 minutos), en lugar de la sesión PHP. */
  token: string;
}
