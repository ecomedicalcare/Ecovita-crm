import { randomUUID } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { env } from '@/lib/env';
import { ej, sel, uno } from '@/lib/pg';
import { esDeConfianza } from '../confianza';
import { avisarUsuario } from '../correo';
import { crearPendiente } from '../pendiente2fa';
import { segLog, type Peticion } from '../registro';
import { COLUMNA, NOMBRE, type Identidad, type Proveedor } from './proveedores';

/**
 * acc-2/acc-3 · A qué cuenta de Ecognia entra quien vuelve de Google o Microsoft. No hay registro libre: solo entra a
 * una cuenta que ya existe, primero por el identificador ya vinculado y, la primera vez, por el mismo correo verificado
 * (y queda vinculada). Decisión A3 de Carlos (8-dic-2026): administradores y superadmin con 2FA activa escriben además
 * su código de Ecognia; los demás entran directo.
 */
export type Resultado =
  | { tipo: 'entrar'; uid: number }
  | { tipo: '2fa'; pendiente: string; expira: number }
  | { tipo: 'vinculada' }
  | { tipo: 'error'; codigo: string };

interface Fila {
  id: number;
  rol: string;
  activo: boolean;
  dosfa_activo: boolean;
  origen: string | null;
  email_verificado_en: Date | null;
  aprobado_en: Date | null;
  col: string | null;
}
const CAMPOS = 'id, rol, activo, dosfa_activo, origen, email_verificado_en, aprobado_en';

// Vincular desde Mi perfil: un pase firmado de 5 minutos y un solo uso (lo gasta la ruta de ida)
const claveVincular = () => new TextEncoder().encode(`${env().JWT_ACCESS_SECRET}:vincular`);
/** Para qué es el pase: unir la cuenta (Mi perfil) o conectar OneDrive a los respaldos (res-2). */
export type Motivo = 'vincular' | 'onedrive';
export const paseVincular = (uid: number, p: Proveedor, typ: Motivo = 'vincular') =>
  new SignJWT({ p, typ }).setProtectedHeader({ alg: 'HS256' }).setSubject(String(uid)).setJti(randomUUID())
    .setExpirationTime(Math.floor(Date.now() / 1000) + 300).sign(claveVincular());

export async function gastarPaseVincular(token: string, p: Proveedor, typ: Motivo = 'vincular'): Promise<number> {
  try {
    const { payload } = await jwtVerify(token, claveVincular(), { algorithms: ['HS256'] });
    if (payload.typ !== typ || payload.p !== p || !payload.jti) return 0;
    const n = await ej('INSERT INTO seguridad.tokens_gastados (jti, vence_en) VALUES (:j, to_timestamp(:v)) ON CONFLICT (jti) DO NOTHING', {
      j: payload.jti,
      v: Number(payload.exp),
    });
    return n === 1 ? Number(payload.sub) : 0;
  } catch {
    return 0;
  }
}

async function vincular(p: Proveedor, idt: Identidad, uid: number, ps: Peticion): Promise<Resultado> {
  const col = COLUMNA[p];
  const otro = await uno<{ id: number }>(`SELECT id FROM seguridad.usuarios WHERE ${col} = :id AND id <> :uid AND deleted_at IS NULL`, { id: idt.id, uid });
  if (otro) return { tipo: 'error', codigo: 'externo_en_uso' };
  await ej(`UPDATE seguridad.usuarios SET ${col} = :id WHERE id = :uid AND deleted_at IS NULL`, { id: idt.id, uid });
  await segLog(`vincular_${p}`, `Vinculó su cuenta de ${NOMBRE[p]}`, uid, ps);
  await avisarUsuario(uid, `Vinculaste tu cuenta de ${NOMBRE[p]}`, `Cuenta de ${NOMBRE[p]} vinculada`, [
    `Desde ahora puedes entrar a Ecognia con «Continuar con ${NOMBRE[p]}».`,
    'Si no fuiste tú, entra a Mi perfil, desvincúlala y cambia tu contraseña.',
  ], ps);
  return { tipo: 'vinculada' };
}

function inactiva(u: Fila): string {
  if (u.origen === 'registro' && !u.email_verificado_en) return 'externo_verificar_correo';
  if (u.origen === 'registro' && !u.aprobado_en) return 'externo_pendiente';
  return 'cuenta_inactiva';
}

export async function resolver(p: Proveedor, idt: Identidad, uidVincular: number, req: Request, ps: Peticion): Promise<Resultado> {
  if (uidVincular) return vincular(p, idt, uidVincular, ps);
  const col = COLUMNA[p];
  let u = await uno<Fila>(`SELECT ${CAMPOS}, ${col} AS col FROM seguridad.usuarios WHERE ${col} = :id AND deleted_at IS NULL LIMIT 1`, { id: idt.id });
  if (!u && idt.correo) {
    // Primera vez: el mismo correo verificado, en una cuenta que todavía no tiene otra identidad de este proveedor
    const filas = await sel<Fila>(
      `SELECT ${CAMPOS}, ${col} AS col FROM seguridad.usuarios WHERE lower(email) = :c AND deleted_at IS NULL LIMIT 2`,
      { c: idt.correo },
    );
    // Dos cuentas con el mismo correo: no se adivina cuál; se vincula desde Mi perfil
    u = filas.length === 1 && !filas[0]!.col ? filas[0] : undefined;
    if (u) {
      await ej(`UPDATE seguridad.usuarios SET ${col} = :id WHERE id = :uid AND ${col} IS NULL`, { id: idt.id, uid: u.id });
      await segLog(`vincular_${p}`, `Su cuenta de ${NOMBRE[p]} quedó vinculada al entrar por primera vez`, Number(u.id), ps);
    }
  }
  if (!u) {
    await segLog(`${p}_sin_cuenta`, `Intento de entrar con ${NOMBRE[p]} sin una cuenta de Ecognia`, null, ps);
    return { tipo: 'error', codigo: 'externo_sin_cuenta' };
  }
  const uid = Number(u.id);
  if (!u.activo) return { tipo: 'error', codigo: inactiva(u) };
  // SEG-L-011 (Carlos, 27-dic-2026, reemplaza la decisión A3): entrar con Google o Microsoft también pide el código a
  // todo el que tenga el 2FA activo, sea cual sea su rol. Si alguien roba su cuenta de Google, no entra a Ecognia.
  if (u.dosfa_activo && !(await esDeConfianza(req, uid))) {
    const { token, expira } = await crearPendiente(uid, NOMBRE[p]);
    return { tipo: '2fa', pendiente: token, expira };
  }
  return { tipo: 'entrar', uid };
}
