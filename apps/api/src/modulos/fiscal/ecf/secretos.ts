import { createHash } from 'node:crypto';
import { cifrar, descifrar } from '@/lib/cifrado';
import { ej, uno, type Cliente } from '@/lib/pg';

/** Secretos del e-CF (fin-5b), cifrados en finanzas.ecf_secretos. Nunca salen al navegador: solo «cargado sí/no». */
export type ClaveSecreto = 'certificado' | 'clave_certificado' | 'proveedor_api_key';

export async function guardarSecreto(clave: ClaveSecreto, datos: Buffer, uid: number, c?: Cliente) {
  await ej(`INSERT INTO finanzas.ecf_secretos (clave, valor, actualizado_por) VALUES (:clave, :valor, :uid)
    ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_por = excluded.actualizado_por, actualizado_en = now()`, { clave, valor: cifrar(datos), uid }, c);
}
export async function borrarSecreto(clave: ClaveSecreto) { await ej(`DELETE FROM finanzas.ecf_secretos WHERE clave = :clave`, { clave }); }

/** null si no está o si ya no se puede descifrar (se cambió la clave de cifrado). */
export async function leerSecreto(clave: ClaveSecreto): Promise<Buffer | null> {
  const r = await uno<{ valor: Buffer }>(`SELECT valor FROM finanzas.ecf_secretos WHERE clave = :clave`, { clave });
  if (!r) return null;
  try { return descifrar(r.valor); } catch { return null; }
}
export async function haySecreto(clave: ClaveSecreto) { return !!(await uno(`SELECT 1 AS x FROM finanzas.ecf_secretos WHERE clave = :clave`, { clave })); }
export const huellaDe = (b: Buffer | null) => (b ? createHash('sha256').update(b).digest('hex').slice(0, 16) : '');
