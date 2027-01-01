import { leerObjeto } from '@/lib/cuerpo';
import { json, responderError } from '@/lib/http';
import { mensajeCaptcha, revisarCaptcha } from '@/modulos/acceso/captcha';
import { hostDe, peticionDe } from '@/modulos/acceso/peticion';
import { solicitarAcceso, type DatosSolicitud } from '@/modulos/acceso/solicitud';

export const runtime = 'nodejs';

/** POST /api/auth/registro — «Solicitar acceso» de login.php (type=register), con su verificación humana. */
export async function POST(req: Request) {
  try {
    const p = peticionDe(req);
    const d = (await leerObjeto(req)) as DatosSolicitud & { captcha?: unknown };
    const motivo = await revisarCaptcha(typeof d.captcha === 'string' ? d.captcha : '', 'registro', p.ip, hostDe(req));
    if (motivo) return json({ success: false, error: mensajeCaptcha(motivo), codigo: 'recaptcha', captcha: motivo });
    const texto = (v: unknown) => (typeof v === 'string' ? v : '');
    return json(
      await solicitarAcceso(
        { nombre: texto(d.nombre), email: texto(d.email), usuario: texto(d.usuario), password: texto(d.password), password2: texto(d.password2), nota: texto(d.nota), sitio_web: texto(d.sitio_web), form: texto(d.form) },
        p,
      ),
    );
  } catch (e) {
    return responderError(e);
  }
}
