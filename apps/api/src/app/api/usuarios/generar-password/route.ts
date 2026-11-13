import { json } from '@/lib/http';
import { soloSuperadmin } from '@/modulos/perfil/rutaAdmin';
import { generarPassword } from '@/modulos/usuarios/alta';

export const runtime = 'nodejs';

/** GET /api/usuarios/generar-password — una contraseña segura que cumple la política (generar_password). */
export const GET = soloSuperadmin(async () => json({ password: await generarPassword() }, { headers: { 'Cache-Control': 'no-store' } }));
