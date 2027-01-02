import { leerCon } from '@/lib/esquema';
import { json, responderError } from '@/lib/http';
import { mensajeCaptcha, revisarCaptcha } from '@/modulos/acceso/captcha';
import { registroSchema } from '@/modulos/acceso/esquemas';
import { hostDe, peticionDe } from '@/modulos/acceso/peticion';
import { solicitarAcceso } from '@/modulos/acceso/solicitud';

export const runtime = 'nodejs';

/** POST /api/auth/registro — «Solicitar acceso» de login.php (type=register), con su verificación humana. */
export async function POST(req: Request) {
  try {
    const p = peticionDe(req);
    const { captcha, ...d } = await leerCon(req, registroSchema);
    const motivo = await revisarCaptcha(captcha, 'registro', p.ip, hostDe(req));
    if (motivo) return json({ success: false, error: mensajeCaptcha(motivo), codigo: 'recaptcha', captcha: motivo });
    return json(await solicitarAcceso(d, p));
  } catch (e) {
    return responderError(e);
  }
}
