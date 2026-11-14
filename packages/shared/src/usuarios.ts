import { z } from 'zod';

/**
 * Gestión de usuarios (gestionar-usuarios.php + api-usuarios.php): solo el superadministrador. Fila de la lista (sin
 * secretos: nunca el hash, el secreto 2FA, los códigos ni google_id), pulso (KPIs) y el alta.
 */
export interface FilaUsuario {
  id: number;
  username: string;
  email: string;
  nombre: string;
  telefono: string;
  rol: string;
  activo: boolean;
  foto: string;
  creado: string | null;
  creadoPor: string | null;
  ultimoAcceso: string | null;
  /** Última actividad de una sesión (para «Conectado ahora»: menos de 15 minutos). */
  actividad: string | null;
  sesiones: number;
  dosfa: boolean;
  dosfaExigida: boolean;
  bloqueado: boolean;
  intentos: number;
  cambioPendiente: boolean;
  google: boolean;
  /** Id del perfil de médico vinculado a esta cuenta (Médicos), si tiene. */
  medico: number | null;
  invitacionPendiente: boolean;
  /** Dispositivos a la vez (0 = sin límite). */
  limite: number;
  /** Solicitudes de acceso: ya confirmó su correo y lo que escribió al pedir acceso. */
  verificado: boolean;
  nota: string;
}

export interface StatsUsuarios {
  porRol: Record<string, number>;
  total: number;
  activos: number;
  inactivos: number;
  conectados: number;
  pendientes: number;
  con2fa: number;
  bloqueados: number;
}

export interface ListaUsuarios {
  usuarios: FilaUsuario[];
  stats: StatsUsuarios;
  yo: number;
  registroPublico: boolean;
  /** Requisitos de contraseña de la política (para el medidor de la contraseña temporal). */
  requisitos: Record<string, [string, number | boolean]>;
}

/** Roles con su ícono, color y descripción (gu_roles + perm_roles del CRM). */
export const ROLES_INFO: Record<string, readonly [nombre: string, icono: string, color: string, descripcion: string]> = {
  superadmin: ['Superadministrador', 'crown', '#dc2626', 'Todo el sistema, incluida la gestión de usuarios y la seguridad'],
  admin: ['Administrador', 'shield', '#ea580c', 'Acceso amplio a la operación y la configuración'],
  editor: ['Personal', 'user-round-check', '#0891b2', 'Trabajo diario: agenda, pacientes, documentos clínicos'],
  visor: ['Solo lectura', 'eye', '#64748b', 'Consulta sin poder crear ni modificar'],
};

const usuarioRe = /^[a-zA-Z0-9._]{3,40}$/;

/** Alta: invitación por correo (elige su contraseña) o contraseña temporal (debe cambiarla al entrar). */
export const nuevoUsuarioSchema = z
  .object({
    nombre: z.string().trim().min(1, 'El nombre completo es obligatorio (máximo 120 caracteres).').max(120, 'El nombre completo es obligatorio (máximo 120 caracteres).'),
    username: z.string().trim().regex(usuarioRe, 'El usuario debe tener 3 a 40 caracteres: letras, números, punto o guion bajo.'),
    email: z.string().trim().toLowerCase().email('El formato del correo no es válido.').max(190, 'El formato del correo no es válido.'),
    telefono: z.string().trim().max(20).default(''),
    rol: z.enum(['superadmin', 'admin', 'editor', 'visor'], { message: 'El rol no es válido.' }),
    modo: z.enum(['invitacion', 'temporal']).default('invitacion'),
    password: z.string().max(200).default(''),
  })
  .refine((d) => d.modo !== 'temporal' || d.password !== '', { message: 'Escribe la contraseña temporal o usa «Generar».', path: ['password'] });
export type NuevoUsuario = z.input<typeof nuevoUsuarioSchema>;

export type RespuestaAlta = { success: true; mensaje: string; id: number; correo: boolean } | { success: false; error: string };

/** Permisos por defecto de cada rol (Gestión de usuarios › Permisos por defecto). */
export interface PlantillasRoles {
  plantillas: Record<string, Record<string, number>>;
  fabrica: Record<string, Record<string, number>>;
}
export const guardarPermisosSchema = z.object({ valores: z.record(z.string(), z.union([z.number(), z.boolean()])) });
export const plantillaSchema = z.discriminatedUnion('accion', [
  z.object({ accion: z.literal('guardar'), rol: z.enum(['admin', 'editor', 'visor']), valores: z.record(z.string(), z.union([z.number(), z.boolean()])), aplicarATodos: z.boolean().default(false) }),
  z.object({ accion: z.literal('restaurar'), rol: z.enum(['admin', 'editor', 'visor']) }),
]);
export type RespuestaPlantilla = { success: true; mensaje: string; plantilla: Record<string, number>; aplicados: number } | { success: false; error: string };

/** Solicitudes del registro público (aprobar con rol o rechazar). */
export const solicitudSchema = z.discriminatedUnion('accion', [
  z.object({ accion: z.literal('aprobar'), rol: z.enum(['admin', 'editor', 'visor']) }),
  z.object({ accion: z.literal('rechazar'), avisar: z.boolean().default(true) }),
]);

/** Papelera de usuarios (papelera-usuarios.php): 90 días de retención. */
export interface FilaPapelera {
  id: number;
  usuarioId: number;
  username: string;
  email: string;
  nombre: string;
  rol: string;
  eliminado: string | null;
  eliminadoPor: string | null;
  motivo: string;
  expira: string | null;
  dias: number;
}
export interface ListaPapelera {
  filas: FilaPapelera[];
  total: number;
  enPapelera: number;
  expiranPronto: number;
  pagina: number;
  paginas: number;
}
export interface DetallePapelera {
  usuario: FilaPapelera & { telefono: string; creado: string | null; ultimoAcceso: string | null };
  /** Permisos que tenía (solo los encendidos, con su etiqueta). */
  permisos: string[];
}
export const papeleraSchema = z.discriminatedUnion('accion', [
  z.object({ accion: z.literal('restaurar'), ids: z.array(z.number().int().positive()).min(1).max(200) }),
  z.object({ accion: z.literal('eliminar'), ids: z.array(z.number().int().positive()).min(1).max(200) }),
  z.object({ accion: z.literal('vaciar') }),
]);
export const moverPapeleraSchema = z.object({ motivo: z.string().trim().max(255).default('') });
