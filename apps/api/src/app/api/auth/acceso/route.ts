import { env } from '@/lib/env';
import { json, responderError } from '@/lib/http';
import { claveSitio, tipoCaptcha } from '@/modulos/acceso/captcha';
import { configurados } from '@/modulos/acceso/externo/proveedores';
import { marcaAcceso, politica, requisitosPassword } from '@/modulos/acceso/politica';
import { firmarFormulario } from '@/modulos/acceso/tokens';

export const runtime = 'nodejs';

/**
 * GET /api/auth/acceso — lo que login.php pone en la página antes de dibujarla: nombre y logos de la clínica,
 * si «Solicitar acceso» está abierto, la verificación humana (tipo y clave pública), los requisitos de contraseña,
 * los días de «confiar en este dispositivo» y la marca de tiempo del formulario. Sin sesión: no expone nada privado.
 */
export async function GET() {
  try {
    const pol = await politica();
    return json(
      {
        clinica: await marcaAcceso(),
        registroAbierto: pol.registroPublico,
        captcha: { tipo: tipoCaptcha(), sitekey: claveSitio() },
        // recuperar-contrasena.php solo usa reCAPTCHA (si tiene sus claves), aunque el login use Turnstile
        recaptchaRecuperar: env().RECAPTCHA_SITE_KEY && env().RECAPTCHA_SECRET_KEY ? env().RECAPTCHA_SITE_KEY : '',
        resetMinutos: pol.resetMinutos,
        req: requisitosPassword(pol),
        confianzaDias: pol.confianzaDias,
        form: await firmarFormulario(),
        // acc-2/acc-3: botones de Google y Microsoft solo si el servidor tiene sus claves
        externos: configurados(),
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (e) {
    return responderError(e);
  }
}
