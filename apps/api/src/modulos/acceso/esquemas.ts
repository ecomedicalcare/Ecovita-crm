import { z } from 'zod';
import { DATOS_INVALIDOS, idOpcional, marcada, texto } from '../../lib/esquema';

/** N3-03 · Lo que se acepta en las rutas de /api/auth y de Mi perfil. El largo correcto y los mensajes de cada campo los da el servicio. */
const clave = texto(1000);
const usuario = texto(1000);
const enlace = texto(2000);
const captcha = texto(10_000);
const codigo = texto(200).transform((v) => v.slice(0, 20));
const ACCION = { error: 'Acción no válida.' };
/** Lo que entrega el navegador al usar una llave de acceso: su contenido lo verifica la librería de WebAuthn. */
const respuestaLlave = z.record(z.string(), z.unknown(), { error: DATOS_INVALIDOS });

// Sin sesión
export const loginSchema = z.object({ usuario: usuario.transform((v) => v.trim()), password: clave, captcha });
export const dosPasosSchema = z.object({ pendiente: enlace, codigo, confiar: marcada });
export const entrarLlaveSchema = z.discriminatedUnion('accion', [
  z.object({ accion: z.literal('opciones') }),
  z.object({ accion: z.literal('entrar'), reto: enlace, respuesta: respuestaLlave }),
], ACCION);
export const recuperarSchema = z.object({ usuario, captcha });
export const registroSchema = z.object({
  nombre: usuario, email: usuario, usuario, password: clave, password2: clave, nota: texto(5000), sitio_web: texto(2000), form: enlace, captcha,
});
export const restablecerSchema = z.object({ t: enlace, invitacion: marcada, password: clave, password2: clave });
export const enlaceSchema = z.object({ t: enlace });
export const cambioObligatorioSchema = z.object({ actual: clave, password: clave, password2: clave });

// Mi perfil
export const perfil2faSchema = z.discriminatedUnion('accion', [
  z.object({ accion: z.literal('iniciar') }),
  z.object({ accion: z.literal('confirmar'), token: enlace, codigo }),
  z.object({ accion: z.literal('verificar'), codigo }),
  z.object({ accion: z.literal('desactivar'), password: clave, codigo }),
  z.object({ accion: z.literal('codigos'), password: clave, codigo }),
], ACCION);
export const confirmarSchema = z.object({ password: clave });
export const passwordSchema = z.object({ actual: clave, nueva: clave, confirmar: clave });
/** Sin `id` se olvidan todos: un número mal escrito se rechaza en vez de contar como «todos». */
export const dispositivoSchema = z.object({ id: z.number({ error: DATOS_INVALIDOS }).int(DATOS_INVALIDOS).positive(DATOS_INVALIDOS).nullish().transform((v) => v ?? null) });
export const externoSchema = z.object({ accion: z.enum(['vincular', 'desvincular'], ACCION), proveedor: texto(40), password: clave });
export const llavesSchema = z.discriminatedUnion('accion', [
  z.object({ accion: z.literal('opciones'), password: clave }),
  z.object({ accion: z.literal('registrar'), reto: enlace, respuesta: respuestaLlave, nombre: texto(500) }),
  z.object({ accion: z.literal('renombrar'), id: idOpcional, nombre: texto(500) }),
  z.object({ accion: z.literal('quitar'), id: idOpcional }),
], ACCION);
export const sesionesSchema = z.discriminatedUnion('accion', [
  z.object({ accion: z.literal('cerrar_otras') }),
  z.object({ accion: z.literal('cerrar'), id: texto(200) }),
  z.object({ accion: z.literal('renombrar'), id: texto(200), nombre: texto(500) }),
], ACCION);

/** N3-03 · La empresa que se crea al entrar por primera vez; el RNC y lo obligatorio los revisa acceso/empresa.ts. */
export const crearEmpresaSchema = z.object({ tipo: texto(20), rnc: texto(100), regimen: texto(40), razon_social: texto(1000), nombre_comercial: texto(1000), direccion: texto(5000), telefono: texto(200), correo: texto(500) });
