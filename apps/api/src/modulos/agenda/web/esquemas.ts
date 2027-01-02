import { z } from 'zod';
import { DATOS_INVALIDOS, texto } from '@/lib/esquema';

/** N3-03 · Lista de espera pública: el servicio recorta los textos y revisa el nombre y el teléfono. El captcha llega con el nombre que pone cada proveedor. */
const captcha = texto(10_000);
export const esperaWebSchema = z.object({
  nombre: texto(500), telefono: texto(100), preferencia: texto(40), item: z.coerce.number({ error: DATOS_INVALIDOS }).int(DATOS_INVALIDOS).nullish(),
  sitio_web: texto(2000), captcha: captcha.optional(), 'cf-turnstile-response': captcha.optional(), 'g-recaptcha-response': captcha.optional(),
});
