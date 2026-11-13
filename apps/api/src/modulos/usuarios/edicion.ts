import { QueryTypes } from 'sequelize';
import type { RespuestaPerfil, RespuestaPlantilla } from '@ecovita/shared';
import { ROLES_INFO } from '@ecovita/shared';
import { sequelize } from '@/lib/db';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { aplicar, guardarPlantilla, permisosDe, plantilla, plantillaBase } from './permisos';

/**
 * Guardar permisos = usuarios-permisos.php (POST) y las plantillas de cada rol = guardar_plantilla / restaurar_plantilla
 * de api-usuarios.php. Se registra qué cambió (antes y después solo de los permisos que cambiaron).
 */
const cambios = (a: Record<string, number>, b: Record<string, number>) => Object.keys(b).filter((k) => !!a[k] !== !!b[k]);
const solo = (v: Record<string, number>, ks: string[]) => Object.fromEntries(ks.map((k) => [k, v[k] ?? 0]));
const aNumeros = (v: Record<string, number | boolean>) => Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x ? 1 : 0]));

export async function guardarPermisos(yo: number, uid: number, valores: Record<string, number | boolean>, p: Peticion): Promise<RespuestaPerfil> {
  const [u] = await sequelize().query<{ nombre: string | null; rol: string }>('SELECT nombre_completo AS nombre, rol FROM admin_users WHERE id = :uid', {
    type: QueryTypes.SELECT, replacements: { uid },
  });
  if (!u) return { success: false, error: 'Usuario no encontrado.' };
  if (u.rol === 'superadmin') return { success: false, error: 'El superadministrador siempre tiene todos los permisos.' };
  const antes = await permisosDe(uid);
  if (!(await aplicar(uid, aNumeros(valores)))) return { success: false, error: 'No se pudieron guardar los permisos.' };
  const despues = await permisosDe(uid);
  const c = cambios(antes, despues);
  await registrarLog(yo, 'editar_permisos', 'usuarios', `Actualizó los permisos de ${u.nombre ?? uid} (${c.length} cambio(s))`, p, { antes: solo(antes, c), nuevos: solo(despues, c), referencia: uid });
  return { success: true, mensaje: c.length ? `Permisos guardados (${c.length} cambio(s)). Si está conectado, se aplican en menos de 2 minutos en el CRM y en menos de 15 en Ecognia.` : 'No había cambios.' };
}

export async function guardarPlantillaRol(yo: number, rol: string, valores: Record<string, number | boolean>, aTodos: boolean, p: Peticion): Promise<RespuestaPlantilla> {
  const nombre = ROLES_INFO[rol]?.[0] ?? rol;
  const antes = await plantilla(rol);
  if (!(await guardarPlantilla(rol, aNumeros(valores)))) return { success: false, error: 'No se pudo guardar la plantilla.' };
  const nueva = await plantilla(rol);
  const c = cambios(antes, nueva);
  await registrarLog(yo, 'editar_plantilla', 'usuarios', `Actualizó los permisos por defecto del rol «${nombre}»`, p, { antes: solo(antes, c), nuevos: solo(nueva, c) });
  let aplicados = 0;
  if (aTodos) {
    const ids = await sequelize().query<{ id: number }>('SELECT id FROM admin_users WHERE rol = :rol', { type: QueryTypes.SELECT, replacements: { rol } });
    for (const { id } of ids) if (await aplicar(Number(id), nueva)) aplicados++;
  }
  return {
    success: true, plantilla: nueva, aplicados,
    mensaje: `Plantilla guardada.${aplicados ? ` Se aplicó a ${aplicados} usuario(s) con ese rol.` : ' Se usará para las cuentas nuevas con este rol.'}`,
  };
}

export async function restaurarPlantilla(yo: number, rol: string, p: Peticion): Promise<RespuestaPlantilla> {
  if (!(await guardarPlantilla(rol, plantillaBase(rol)))) return { success: false, error: 'No se pudo restaurar la plantilla.' };
  await registrarLog(yo, 'editar_plantilla', 'usuarios', `Restauró los permisos de fábrica del rol «${ROLES_INFO[rol]?.[0] ?? rol}»`, p);
  return { success: true, plantilla: await plantilla(rol), aplicados: 0, mensaje: 'Plantilla restaurada a la de fábrica.' };
}
