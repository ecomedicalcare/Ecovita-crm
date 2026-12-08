import { generateRegistrationOptions, verifyRegistrationResponse, type RegistrationResponseJSON } from '@simplewebauthn/server';
import type { LlaveAcceso, RespuestaPerfil } from '@ecovita/shared';
import { ej, sel, uno } from '@/lib/pg';
import { fallo, verificarActual } from '@/modulos/perfil/actual';
import { avisarUsuario } from '../correo';
import { resumenAgente } from '../huellas';
import { segLog, type Peticion } from '../registro';
import { NOMBRE_RP, firmarReto, gastarReto, idOpaco, type Rp } from './rp';

/**
 * acc-1 · Llaves de acceso en Mi perfil › Seguridad: agregar (pide la contraseña, como todo cambio de seguridad),
 * renombrar y quitar. Cada alta y baja va a la bitácora y se avisa por correo: si alguien agrega una llave en una
 * sesión robada, el dueño se entera.
 */
const MAX_LLAVES = 10;
const limpiarNombre = (n: unknown) => String(n ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);

export const listarLlaves = (uid: number) =>
  sel<LlaveAcceso>(
    `SELECT id, nombre, respaldada, creado_en AS "creadoEn", ultimo_uso AS "ultimoUso"
       FROM seguridad.llaves_acceso WHERE usuario_id = :uid AND deleted_at IS NULL ORDER BY creado_en`,
    { uid },
  );

/** Paso 1: contraseña correcta → opciones para el navegador y el reto firmado. */
export async function opcionesRegistro(uid: number, pwd: string, rp: Rp, p: Peticion) {
  const v = await verificarActual(uid, pwd, p);
  if (v !== 'ok') return fallo(v, 'Contraseña incorrecta.');
  const u = await uno<{ usuario: string; nombre: string | null }>('SELECT usuario, nombre FROM seguridad.usuarios WHERE id = :uid', { uid });
  const ya = await sel<{ id: string; transportes: string[] }>(
    'SELECT credencial_id AS id, transportes FROM seguridad.llaves_acceso WHERE usuario_id = :uid AND deleted_at IS NULL',
    { uid },
  );
  if (!u) return { success: false as const, error: 'No se pudo cargar tu perfil.' };
  if (ya.length >= MAX_LLAVES) return { success: false as const, error: `Ya tienes ${MAX_LLAVES} llaves. Quita una que no uses para agregar otra.` };
  const opciones = await generateRegistrationOptions({
    rpName: NOMBRE_RP,
    rpID: rp.id,
    userName: u.usuario,
    userDisplayName: u.nombre || u.usuario,
    userID: idOpaco(uid),
    attestationType: 'none',
    // Un mismo equipo no registra dos veces la misma llave
    excludeCredentials: ya.map((c) => ({ id: c.id, transports: c.transportes as never })),
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
  });
  return { success: true as const, opciones, reto: await firmarReto('llave-reg', opciones.challenge, uid) };
}

/** Paso 2: la respuesta del equipo → se verifica y se guarda la llave. */
export async function registrarLlave(uid: number, reto: string, respuesta: unknown, nombreCrudo: unknown, rp: Rp, p: Peticion): Promise<RespuestaPerfil> {
  const r = await gastarReto('llave-reg', reto);
  if (!r || r.uid !== uid) return { success: false, error: 'La solicitud venció. Vuelve a intentarlo.' };
  let v;
  try {
    v = await verifyRegistrationResponse({
      response: respuesta as RegistrationResponseJSON,
      expectedChallenge: r.reto,
      expectedOrigin: rp.origen,
      expectedRPID: rp.id,
      requireUserVerification: true,
    });
  } catch {
    v = null;
  }
  if (!v?.verified) return { success: false, error: 'No se pudo comprobar la llave. Vuelve a intentarlo.' };
  const c = v.registrationInfo.credential;
  const nombre = limpiarNombre(nombreCrudo) || `Llave de ${resumenAgente(p.ua)}`.slice(0, 60);
  const n = await ej(
    `INSERT INTO seguridad.llaves_acceso (usuario_id, credencial_id, clave_publica, contador, transportes, respaldada, nombre)
     VALUES (:uid, :cid, :clave, :contador, :tr, :resp, :nombre) ON CONFLICT DO NOTHING`,
    { uid, cid: c.id, clave: Buffer.from(c.publicKey), contador: c.counter, tr: c.transports ?? [], resp: v.registrationInfo.credentialBackedUp, nombre },
  );
  if (n !== 1) return { success: false, error: 'Esa llave ya está registrada.' };
  await segLog('agregar_llave', `Agregó la llave de acceso «${nombre}»`, uid, p);
  await avisarUsuario(uid, 'Agregaste una llave de acceso', 'Llave de acceso agregada', [
    `Se agregó la llave «${nombre}» a tu cuenta. Con ella puedes entrar con tu huella, tu rostro o el PIN de tu equipo.`,
    'Si no fuiste tú, entra a Mi perfil › Seguridad, quita la llave y cambia tu contraseña.',
  ], p);
  return { success: true, mensaje: 'Llave de acceso agregada.' };
}

export async function renombrarLlave(uid: number, id: number, nombreCrudo: unknown, p: Peticion): Promise<RespuestaPerfil> {
  const nombre = limpiarNombre(nombreCrudo);
  if (!nombre) return { success: false, error: 'Escribe un nombre para la llave.' };
  const n = await ej('UPDATE seguridad.llaves_acceso SET nombre = :nombre WHERE id = :id AND usuario_id = :uid AND deleted_at IS NULL', { nombre, id, uid });
  if (n !== 1) return { success: false, error: 'No se encontró la llave.' };
  await segLog('renombrar_llave', `Renombró una llave de acceso a «${nombre}»`, uid, p);
  return { success: true, mensaje: 'Nombre guardado.' };
}

export async function quitarLlave(uid: number, id: number, p: Peticion): Promise<RespuestaPerfil> {
  const f = await uno<{ nombre: string }>(
    'UPDATE seguridad.llaves_acceso SET deleted_at = now() WHERE id = :id AND usuario_id = :uid AND deleted_at IS NULL RETURNING nombre',
    { id, uid },
  );
  if (!f) return { success: false, error: 'No se encontró la llave.' };
  await segLog('quitar_llave', `Quitó la llave de acceso «${f.nombre}»`, uid, p);
  await avisarUsuario(uid, 'Quitaste una llave de acceso', 'Llave de acceso quitada', [`La llave «${f.nombre}» ya no sirve para entrar a tu cuenta.`], p);
  return { success: true, mensaje: 'Llave quitada.' };
}
