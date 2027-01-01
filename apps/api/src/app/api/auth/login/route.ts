import { buscarUsuario } from '@/lib/auth/cuenta';
import { leerObjeto } from '@/lib/cuerpo';
import { json, responderError } from '@/lib/http';
import { emitirSesion } from '@/lib/auth/sesion';
import { mensajeCaptcha, revisarCaptcha } from '@/modulos/acceso/captcha';
import { anotarEntrada, procesarLogin } from '@/modulos/acceso/login';
import { destinoDe } from '@/modulos/acceso/pasos';
import { hostDe, peticionDe } from '@/modulos/acceso/peticion';

export const runtime = 'nodejs';

/**
 * POST /api/auth/login — el envío del formulario de login.php (type=login). Responde siempre JSON con la forma del
 * CRM: { success, error, codigo, captcha?, requiere_2fa?, ir? }. Con éxito, además el access token y el usuario
 * (el refresh token va en la cookie httpOnly).
 */
export async function POST(req: Request) {
  try {
    const p = peticionDe(req);
    const d = (await leerObjeto(req)) as { usuario?: unknown; password?: unknown; captcha?: unknown };
    const usuario = typeof d.usuario === 'string' ? d.usuario.trim() : '';
    const password = typeof d.password === 'string' ? d.password : '';

    const motivo = await revisarCaptcha(typeof d.captcha === 'string' ? d.captcha : '', 'login', p.ip, hostDe(req));
    if (motivo) return json({ success: false, error: mensajeCaptcha(motivo), codigo: 'recaptcha', captcha: motivo });

    if (usuario === '' || password === '' || [...usuario].length > 190 || Buffer.byteLength(password) > 200) {
      return json({ success: false, error: 'Escribe tu usuario (o correo) y tu contraseña.' });
    }

    const r = await procesarLogin(usuario, password, req, p);
    if ('requiere_2fa' in r) return json({ ...r, ir: '/verificar-2fa' });
    if (!r.success) return json(r);

    const user = await buscarUsuario(r.uid);
    if (!user) return json({ success: false, error: 'Usuario o contraseña incorrectos.', codigo: 'credenciales' });
    const sesion = await emitirSesion(user, { ip: p.ip, userAgent: p.ua });
    await anotarEntrada(r.uid, 'contraseña', p);
    return json({ success: true, ir: destinoDe(sesion.usuario.pasos), ...sesion });
  } catch (e) {
    return responderError(e);
  }
}
