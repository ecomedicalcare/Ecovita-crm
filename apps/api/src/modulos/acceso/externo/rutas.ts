import { NextResponse } from 'next/server';
import { buscarUsuario } from '@/lib/auth/cuenta';
import { env } from '@/lib/env';
import { emitirSesion } from '@/lib/auth/sesion';
import { anotarEntrada } from '../login';
import { destinoDe } from '../pasos';
import { peticionDe } from '../peticion';
import { gastarPaseVincular, resolver } from './cuenta';
import { conectar } from '@/modulos/respaldos/nube/conexion';
import { copiarNube } from '@/modulos/respaldos/nube/copiar';
import { completar, iniciar } from './flujo';
import { NOMBRE, type Proveedor } from './proveedores';

/**
 * acc-2/acc-3 · Las dos rutas públicas de cada proveedor: /api/auth/<p> (ida) y /api/auth/<p>/callback (vuelta).
 * Responden siempre con una redirección a una pantalla de Ecognia; los avisos van como código de una lista blanca.
 */
const a = (req: Request, ruta: string) => NextResponse.redirect(new URL(ruta, env().APP_URL || new URL(req.url).origin), 303);

export async function ida(p: Proveedor, req: Request) {
  const paseNube = p === 'microsoft' ? new URL(req.url).searchParams.get('onedrive') : null;
  if (paseNube) {
    const quien = await gastarPaseVincular(paseNube, p, 'onedrive');
    const url = quien ? await iniciar(p, req, quien, true) : null;
    return url ? NextResponse.redirect(url, 303) : a(req, '/base-datos?onedrive=vencido');
  }
  const pase = new URL(req.url).searchParams.get('vincular');
  const uid = pase ? await gastarPaseVincular(pase, p) : 0;
  if (pase && !uid) return a(req, '/perfil?tab=datos&externo=vencido');
  const url = await iniciar(p, req, uid);
  if (!url) return a(req, '/login?error=externo_no_configurado');
  return NextResponse.redirect(url, 303);
}

export async function vuelta(p: Proveedor, req: Request) {
  const ps = peticionDe(req);
  const v = await completar(p, req);
  if (!v.ok && v.onedrive) return a(req, `/base-datos?onedrive=${v.motivo}`);
  if (v.ok && v.permiso) {
    const r = await conectar(v.uid, v.identidad.id, v.permiso, ps);
    if (r === 'listo') void copiarNube(); // la primera copia empieza enseguida; puede tardar horas y no se espera
    return a(req, `/base-datos?onedrive=${r}`);
  }
  if (!v.ok) return a(req, v.uid ? '/perfil?tab=datos&externo=fallo' : `/login?error=externo_${v.motivo}`);
  const r = await resolver(p, v.identidad, v.uid, req, ps);
  if (r.tipo === 'vinculada') return a(req, `/perfil?tab=datos&externo=${p}`);
  if (r.tipo === 'error') return a(req, v.uid ? `/perfil?tab=datos&externo=${r.codigo === 'externo_en_uso' ? 'en_uso' : 'fallo'}` : `/login?error=${r.codigo}`);
  // El pendiente viaja en el fragmento (#): no llega a ningún servidor ni queda en los registros
  if (r.tipo === '2fa') return a(req, `/verificar-2fa#p=${encodeURIComponent(r.pendiente)}&e=${r.expira}`);
  const user = await buscarUsuario(r.uid);
  if (!user) return a(req, '/login?error=externo_sin_cuenta');
  const sesion = await emitirSesion(user, { ip: ps.ip, userAgent: ps.ua });
  await anotarEntrada(r.uid, NOMBRE[p], ps);
  return a(req, destinoDe(sesion.usuario.pasos));
}
