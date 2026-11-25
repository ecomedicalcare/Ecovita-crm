import { createHash } from 'node:crypto';
import { documentoFiscal, type AmbienteEcf, type ConectorEcf, type EstadoEcf, type VerificacionEcf } from '@ecovita/shared';
import { cifradoPropio } from '@/lib/cifrado';
import { sel, uno } from '@/lib/pg';
import { cfgBool, cfgTexto } from '../../acceso/config';
import { exigirCfg, type Quien } from '../../configuracion/comun';
import { abrirP12 } from './certificado';
import { haySecreto, huellaDe, leerSecreto } from './secretos';

/**
 * Estado del asistente de Facturación electrónica (fin-5b): ajustes, certificado (solo sus datos, nunca el archivo),
 * secuencias e-NCF, la última verificación y si sigue vigente (la huella cambia si se toca algo de la configuración).
 */
export async function ajustesEcf() {
  const t = (k: string, d: string) => cfgTexto(k, d);
  return {
    modo: (await t('ecf_modo', 'papel')) === 'electronico' ? 'electronico' as const : 'papel' as const,
    conector: ((await t('ecf_conector', 'directo')) === 'proveedor' ? 'proveedor' : 'directo') as ConectorEcf,
    ambiente: (['pruebas', 'certificacion', 'produccion'].includes(await t('ecf_ambiente', 'pruebas')) ? await t('ecf_ambiente', 'pruebas') : 'pruebas') as AmbienteEcf,
    rnc: (await t('clinic_rnc', '')).trim(), razon: await t('clinic_name', ''),
    requisitos: { autorizacion: await cfgBool('ecf_req_autorizacion', false), certificado: await cfgBool('ecf_req_certificado', false) },
    urls: { base: await t('ecf_url_base', 'https://ecf.dgii.gov.do'), fc: await t('ecf_url_fc', 'https://fc.dgii.gov.do'), estatus: await t('ecf_url_estatus', 'https://statusecf.dgii.gov.do/api/estatusservicios/obtenerestatus') },
    proveedor: { nombre: await t('ecf_prov_nombre', ''), url: await t('ecf_prov_url', ''), auth: ((await t('ecf_prov_auth', 'bearer')) === 'header' ? 'header' : 'bearer') as 'bearer' | 'header',
      auth_header: await t('ecf_prov_auth_header', 'X-Api-Key'), ruta_prueba: await t('ecf_prov_ruta_prueba', '/'), ruta_emitir: await t('ecf_prov_ruta_emitir', ''), ruta_estado: await t('ecf_prov_ruta_estado', '') },
  };
}

/** Huella de todo lo que la verificación prueba: si cambia, la verificación anterior ya no vale. */
export async function huellaActual(a: Awaited<ReturnType<typeof ajustesEcf>>) {
  const s = a.conector === 'directo' ? `${huellaDe(await leerSecreto('certificado'))}|${huellaDe(await leerSecreto('clave_certificado'))}|${a.urls.base}`
    : `${huellaDe(await leerSecreto('proveedor_api_key'))}|${JSON.stringify(a.proveedor)}`;
  return createHash('sha256').update(`${a.conector}|${a.ambiente}|${a.rnc}|${s}`).digest('hex').slice(0, 24);
}

export async function ultimaVerificacion(): Promise<(VerificacionEcf & { huella: string }) | null> {
  return (await uno<VerificacionEcf & { huella: string }>(`SELECT v.id::int AS id, v.creado_en::text AS fecha, v.conector, v.ambiente, v.ok, v.pasos, v.huella,
      coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = v.creado_por), '') AS por
    FROM finanzas.ecf_verificaciones v ORDER BY v.id DESC LIMIT 1`)) ?? null;
}

export async function estadoEcf(q: Quien): Promise<EstadoEcf> {
  exigirCfg(q, 'facturacion_electronica');
  const a = await ajustesEcf(), cert = await leerSecreto('certificado'), clave = await leerSecreto('clave_certificado');
  let info: EstadoEcf['certificado'] = null, certErr = '';
  if (cert) { try { info = abrirP12(cert, clave?.toString('utf8') ?? '').info; } catch (e) { certErr = (e as Error).message; } }
  else if (await haySecreto('certificado')) certErr = 'El certificado guardado no se puede leer (¿cambió la clave de cifrado del servidor?): súbelo de nuevo.';
  const secuencias = await sel<{ codigo: string; disponibles: number }>(`SELECT upper(t.codigo) AS codigo, coalesce(sum(greatest(s.hasta - coalesce(s.actual, s.desde - 1), 0)), 0)::int AS disponibles
    FROM finanzas.ncf_tipos t LEFT JOIN finanzas.ncf_secuencias s ON s.ncf_tipo_id = t.id AND s.deleted_at IS NULL AND coalesce(s.activo, false)
      AND (s.vence_el IS NULL OR s.vence_el >= (now() AT TIME ZONE 'America/Santo_Domingo')::date)
    WHERE t.deleted_at IS NULL AND t.electronico AND coalesce(t.activo, false) AND t.uso IN ('ventas', 'notas') GROUP BY t.codigo, t.orden ORDER BY t.orden`);
  const u = await ultimaVerificacion(), vigente = !!u?.ok && u.huella === (await huellaActual(a));
  const { huella: _h, ...ultima } = u ?? { huella: '' };
  return { modo: a.modo, conector: a.conector, ambiente: a.ambiente, rnc_emisor: documentoFiscal(a.rnc).formato || a.rnc, razon_social: a.razon, requisitos: a.requisitos,
    certificado: info, certificado_error: certErr, clave_api: await haySecreto('proveedor_api_key'), cifrado_propio: cifradoPropio(), proveedor: a.proveedor, urls: a.urls, secuencias,
    ultima: u ? ultima as VerificacionEcf : null, vigente, puede_activar: vigente };
}
