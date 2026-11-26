import { tx } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { exigirCfg, type Quien } from '../../configuracion/comun';
import { registrarLog } from '../../perfil/registro';
import { err } from '../../ventas/comun';
import { abrirP12 } from './certificado';
import { borrarSecreto, guardarSecreto } from './secretos';

/**
 * Subir el certificado (.p12 / .pfx con su clave) o la clave de la API del proveedor (fin-5b). Se comprueba antes de
 * guardar (el certificado debe abrir con la clave y traer la llave privada); queda cifrado y nunca se devuelve.
 */
const MAX = 200 * 1024;

export async function subirCertificado(q: Quien, archivo: File | null, clave: string, p: Peticion) {
  exigirCfg(q, 'facturacion_electronica');
  if (!archivo || !archivo.size) throw err('Elige el archivo del certificado (.p12 o .pfx).');
  if (archivo.size > MAX) throw err('El archivo pasa de 200 KB: no parece un certificado.');
  const b = Buffer.from(await archivo.arrayBuffer());
  let info;
  try { info = abrirP12(b, clave).info; } catch (e) { throw err((e as Error).message); }
  if (info.dias < 0) throw err(`Ese certificado venció el ${info.hasta.slice(0, 10)}.`);
  // Auditoría etapa 1 #10: certificado y clave juntos o ninguno (si no, quedaba el certificado nuevo con la clave vieja)
  await tx(async (c) => {
    await guardarSecreto('certificado', b, q.uid, c);
    await guardarSecreto('clave_certificado', Buffer.from(clave, 'utf8'), q.uid, c);
  });
  await registrarLog(q.uid, 'subir_certificado_ecf', 'finanzas', `Subió el certificado digital del e-CF (${info.titular}, vence ${info.hasta.slice(0, 10)})`, p);
  return { mensaje: `Certificado guardado: ${info.titular}, vence el ${info.hasta.slice(0, 10)}.`, certificado: info };
}

export async function guardarClaveApi(q: Quien, clave: string, p: Peticion) {
  exigirCfg(q, 'facturacion_electronica');
  const k = clave.trim();
  if (k.length < 8 || k.length > 2000) throw err('La clave de la API no parece válida.');
  await guardarSecreto('proveedor_api_key', Buffer.from(k, 'utf8'), q.uid);
  await registrarLog(q.uid, 'clave_api_ecf', 'finanzas', 'Guardó la clave de la API del proveedor de e-CF', p);
  return { mensaje: 'Clave de la API guardada (cifrada).' };
}

export async function quitarSecreto(q: Quien, que: string, p: Peticion) {
  exigirCfg(q, 'facturacion_electronica');
  if (que === 'certificado') { await borrarSecreto('certificado'); await borrarSecreto('clave_certificado'); }
  else if (que === 'clave_api') await borrarSecreto('proveedor_api_key');
  else throw err('No reconocido.');
  await registrarLog(q.uid, 'quitar_secreto_ecf', 'finanzas', que === 'certificado' ? 'Quitó el certificado del e-CF' : 'Quitó la clave de la API del proveedor', p);
  return { mensaje: que === 'certificado' ? 'Certificado eliminado.' : 'Clave de la API eliminada.' };
}
