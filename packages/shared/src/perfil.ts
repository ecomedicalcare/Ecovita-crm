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
  /** acc-3: cuenta de Microsoft 365 vinculada. */
  microsoft: boolean;
  /** acc-2/acc-3: qué proveedores tienen sus claves puestas en el servidor (si no, no se ofrecen). */
  externos: { google: boolean; microsoft: boolean };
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

export interface MedicoVinculado {
  id: number;
  nombre: string;
  especialidad: string | null;
  exequatur: string | null;
  consultorio: string | null;
  activo: boolean;
  firma: boolean;
  sello: boolean;
}

export interface DatosPerfil {
  usuario: UsuarioPerfil;
  stats: { acciones: number; hoy: number; sesiones: number };
  seguridad: SeguridadPerfil;
  /** Requisitos de contraseña de Configuraciones › Seguridad (para el medidor). */
  requisitos: Record<string, [string, number | boolean]>;
  /** Perfil de médico vinculado a esta cuenta (medicos.admin_user_id), si tiene: Mi perfil, Usuarios y Médicos lo enlazan. */
  medico?: MedicoVinculado | null;
  /** Solo en el perfil de otra persona (superadministrador): límite propio de dispositivos y el de la organización. */
  admin?: { limiteCuenta: number | null; limiteDefecto: number; conLimite: boolean; eco: boolean };
}

export const datosPerfilSchema = z.object({
  nombre: z.string().trim().min(1, 'El nombre completo es obligatorio (máx. 120 caracteres).').max(120, 'El nombre completo es obligatorio (máx. 120 caracteres).'),
  email: z.string().trim().toLowerCase().email('Introduce un correo válido.').max(190, 'Introduce un correo válido.'),
  telefono: z.string().trim().max(20, 'El teléfono admite hasta 20 caracteres.').default(''),
  passwordActual: z.string().max(200).optional(),
});
export type DatosPerfilEntrada = z.infer<typeof datosPerfilSchema>;

/** Roles del CRM (admin_users.rol). */
export const ROLES_USUARIO = { superadmin: 'Superadministrador', admin: 'Administrador', editor: 'Personal', visor: 'Solo lectura' } as const;

/** Datos de otra persona que edita el superadministrador (incluye el rol; no pide contraseña). */
export const datosUsuarioSchema = datosPerfilSchema.omit({ passwordActual: true }).extend({
  rol: z.enum(['superadmin', 'admin', 'editor', 'visor']).optional(),
});

/** Acciones del superadministrador sobre otra cuenta (perfil.php?id=X). */
export const accionUsuarioSchema = z.discriminatedUnion('accion', [
  z.object({ accion: z.literal('quitar_2fa') }),
  z.object({ accion: z.literal('password_temporal'), password: z.string().max(200), confirmar: z.string().max(200) }),
  z.object({ accion: z.literal('enviar_enlace') }),
  z.object({ accion: z.literal('forzar_cambio') }),
  z.object({ accion: z.literal('desbloquear') }),
  z.object({ accion: z.literal('estado'), activo: z.boolean() }),
  z.object({ accion: z.literal('limite'), limite: z.string().max(3) }),
  z.object({ accion: z.literal('cerrar_sesiones') }),
  z.object({ accion: z.literal('olvidar_dispositivos') }),
  z.object({ accion: z.literal('reenviar_invitacion') }),
  z.object({ accion: z.literal('aplicar_plantilla') }),
]);
export type AccionUsuario = z.infer<typeof accionUsuarioSchema>;

/** Resumen de permisos de otra persona: por grupo y sección, cuántos tiene de cuántos. */
export interface PermisosResumen {
  rol: string;
  superadmin: boolean;
  /** Valores 0/1 de cada permiso (para el editor), la plantilla de su rol y cuántos difieren de ella. */
  valores: Record<string, number>;
  plantilla: Record<string, number>;
  difiere: number;
  total: number;
  activos: number;
  secciones: { clave: string; nombre: string; color: string; grupo: string; activos: string[]; total: number }[];
}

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

/* ── perfil-2: sesiones, dispositivos, intentos fallidos y actividad ── */

/** Una sesión abierta: del CRM PHP (`crm:<id>`) o de Ecognia (`eco:<familia>`). */
export interface SesionPerfil {
  id: string;
  nombre: string | null;
  userAgent: string;
  ip: string;
  ubicacion: string | null;
  inicio: string | null;
  actividad: string | null;
  actual: boolean;
}
export interface DispositivoPerfil {
  id: number;
  nombre: string;
  ip: string;
  hasta: string;
}
export interface IntentoFallido {
  motivo: string;
  ip: string;
  fecha: string;
}
export interface SeguridadExtra {
  sesiones: SesionPerfil[];
  dispositivos: DispositivoPerfil[];
  intentos: IntentoFallido[];
  /** Dispositivos a la vez (0 = sin límite). */
  limite: number;
  confianzaDias: number;
  bloqueadaHasta: string | null;
  /** Reglas de la organización (Configuraciones › Seguridad), en texto. */
  reglas: string[];
}

export interface ActividadPerfil {
  serie: { d: string; n: number }[];
  acciones: number;
  prev: number;
  diasActivos: number;
  racha: number;
  hoy: number;
  prom: number;
  ultima: string | null;
  modulos: { m: string; n: number }[];
  horas: number[];
  horaPico: number | null;
  certs: number | null;
  certs30: number | null;
  notas: number | null;
  notas30: number | null;
  citas30: number | null;
}
export interface RegistroActividad {
  id: number;
  fecha: string;
  modulo: string;
  accion: string;
  descripcion: string;
  ip: string;
}
export interface HistorialPerfil {
  registros: RegistroActividad[];
  modulos: string[];
}

/** acc-1 · Llave de acceso (passkey) de Mi perfil › Seguridad. La clave pública nunca sale de la API. */
export interface LlaveAcceso {
  id: number;
  nombre: string;
  /** Sincronizada en la nube del equipo (iCloud, Google…) o atada a un solo equipo. */
  respaldada: boolean;
  creadoEn: string;
  ultimoUso: string | null;
}
