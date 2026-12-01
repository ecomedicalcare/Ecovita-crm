import type { CentroCfg, PuntoPuesta } from '@ecovita/shared';
import { uno } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';
import { cfgPuede, esSuper, permitidas, type Quien } from './comun';
import { ultimosCambios } from './escribir';

/**
 * Centro de configuración (nuevo, aprobado por Carlos en el lienzo): la «Puesta a punto» de la clínica (lo que falta
 * para que PDF, correos y WhatsApp salgan completos), las secciones que esta persona puede configurar y los últimos
 * cambios con «Deshacer». `ruta` «crm:<tab>» = la sección todavía se configura en el CRM.
 */
export async function centroCfg(q: Quien): Promise<CentroCfg> {
  const t = (k: string) => cfgTexto(k, '').then((v) => v.trim() !== '');
  const horario = await uno<{ n: number }>('SELECT count(*)::int AS n FROM sistema.horarios_atencion WHERE activo AND deleted_at IS NULL').then((r) => (r?.n ?? 0) > 0).catch(() => false);
  const puntos: (PuntoPuesta & { tab: string })[] = [
    { clave: 'datos', texto: 'Datos y RNC', ok: (await t('clinic_name')) && (await t('clinic_rnc')), ruta: '/configuracion/empresa?s=datos', tab: 'clinica' },
    { clave: 'menu', texto: 'Logo del menú', ok: await t('marca_logo_path'), ruta: '/configuracion/empresa?s=datos', tab: 'clinica' },
    { clave: 'logo', texto: 'Logo del PDF', ok: await t('clinic_logo_path'), ruta: '/configuracion/empresa?s=firma', tab: 'clinica' },
    { clave: 'firma', texto: 'Firma del director', ok: await t('clinic_director_firma_path'), ruta: '/configuracion/empresa?s=firma', tab: 'clinica' },
    { clave: 'sello', texto: 'Sello de la clínica', ok: await t('clinic_sello_path'), ruta: '/configuracion/empresa?s=firma', tab: 'clinica' },
    { clave: 'horario', texto: 'Horario de atención', ok: horario, ruta: '/configuracion/empresa?s=horarios', tab: 'horarios' },
    { clave: 'smtp', texto: 'Correo SMTP', ok: await t('smtp_host'), ruta: '/configuracion/hub?s=smtp', tab: 'smtp' },
    { clave: 'whatsapp', texto: 'WhatsApp conectado', ok: (await t('whatsapp_api_token')) && (await t('whatsapp_phone_number_id')), ruta: '/configuracion/hub?s=notificaciones', tab: 'notificaciones' },
  ];
  return {
    puesta: puntos.filter((x) => cfgPuede(q, x.tab)).map(({ tab: _t, ...x }) => x),
    cambios: await ultimosCambios(q),
    permitidas: permitidas(q),
    superadmin: esSuper(q),
  };
}
