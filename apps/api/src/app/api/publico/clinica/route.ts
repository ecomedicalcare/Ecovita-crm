import { json } from '@/lib/http';
import { cfgTexto } from '@/modulos/acceso/config';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/publico/clinica — sl-3. Datos de contacto de la clínica (los mismos que van impresos en cada documento) para el
 * Centro legal público y el Centro de ayuda: nombre, RNC, correo de privacidad, teléfono, WhatsApp, dirección y logo.
 * Sin datos de pacientes ni de usuarios.
 */
export async function GET() {
  const t = (k: string, d = '') => cfgTexto(k, d).then((v) => v.trim());
  const correo = (await t('clinic_privacidad_email')) || (await t('clinic_email'));
  return json({
    clinica: (await t('clinic_nombre_com')) || (await t('clinic_name', 'ECOMEDICC')), rnc: await t('clinic_rnc'), correo,
    telefono: await t('clinic_phone'), whatsapp: await t('clinic_whatsapp'), direccion: await t('clinic_address'),
    logo: (await t('clinic_logo_path')) || 'images/logoadmin.png',
  }, { headers: { 'Cache-Control': 'public, max-age=300' } });
}
