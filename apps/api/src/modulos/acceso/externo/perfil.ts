import type { RespuestaPerfil } from '@ecovita/shared';
import { ej } from '@/lib/pg';
import { fallo, verificarActual } from '@/modulos/perfil/actual';
import { avisarUsuario } from '../correo';
import { segLog, type Peticion } from '../registro';
import { paseVincular } from './cuenta';
import { COLUMNA, NOMBRE, PROVEEDORES, config, type Proveedor } from './proveedores';

/**
 * acc-2/acc-3 · Mi perfil › Mis datos: vincular o desvincular Google y Microsoft. Las dos acciones piden la contraseña
 * (son una forma de entrar). Vincular devuelve la dirección de ida con un pase de un solo uso: la cuenta queda unida a
 * la persona que vuelve del proveedor, aunque su correo allá sea otro.
 */
export const proveedorDe = (x: unknown): Proveedor | null => (PROVEEDORES.includes(x as Proveedor) ? (x as Proveedor) : null);

export async function iniciarVinculo(uid: number, p: Proveedor, pwd: string, ps: Peticion): Promise<RespuestaPerfil & { url?: string }> {
  if (!config(p)) return { success: false, error: `Entrar con ${NOMBRE[p]} todavía no está configurado.` };
  const v = await verificarActual(uid, pwd, ps);
  if (v !== 'ok') return fallo(v, 'Contraseña incorrecta.');
  return { success: true, mensaje: `Te llevamos a ${NOMBRE[p]}…`, url: `/api/auth/${p}?vincular=${encodeURIComponent(await paseVincular(uid, p))}` };
}

export async function desvincular(uid: number, p: Proveedor, pwd: string, ps: Peticion): Promise<RespuestaPerfil> {
  const v = await verificarActual(uid, pwd, ps);
  if (v !== 'ok') return fallo(v, 'Contraseña incorrecta.');
  await ej(`UPDATE seguridad.usuarios SET ${COLUMNA[p]} = NULL WHERE id = :uid`, { uid });
  await segLog(`desvincular_${p}`, `Desvinculó su cuenta de ${NOMBRE[p]}`, uid, ps);
  await avisarUsuario(uid, `Se desvinculó tu cuenta de ${NOMBRE[p]}`, `${NOMBRE[p]} desvinculado`, [`Ya no podrás entrar con «Continuar con ${NOMBRE[p]}» hasta volver a vincularla.`], ps);
  return { success: true, mensaje: `Cuenta de ${NOMBRE[p]} desvinculada.` };
}
