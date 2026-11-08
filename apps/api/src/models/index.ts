import { sequelize } from '@/lib/db';
import { AdminUser, initAdminUser } from './AdminUser';
import { Paciente, initPaciente } from './Paciente';
import { JwtSesion, initJwtSesion } from './JwtSesion';

let listo = false;

/**
 * Inicializa los modelos una sola vez y los devuelve. Llamar dentro de cada handler (no al importar).
 * La tabla `permisos` no tiene modelo a propósito: ver `permisosDe()` en lib/auth/sesion.ts.
 */
export function modelos() {
  if (!listo) {
    const s = sequelize();
    initAdminUser(s);
    initPaciente(s);
    initJwtSesion(s);
    listo = true;
  }
  return { AdminUser, Paciente, JwtSesion };
}
