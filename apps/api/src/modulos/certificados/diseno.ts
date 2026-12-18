import { plantillaDocSchema, type PdfCert, type PlantillaDoc } from '@ecovita/shared';
import { ej, uno } from '@/lib/pg';
import { cfgBool, recargarConfig } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { exigir, idioma, log, puede, type Quien } from './comun';
import { pdfDatos } from './detalle';

/**
 * doc-2 (F3): el diseño de bloques de los certificados. Cada certificado guarda la versión con la que salió
 * (plantilla_id); el interruptor «Usar el diseño nuevo» decide si los certificados NUEVOS salen con él.
 */
export async function disenoDe(id: number): Promise<PlantillaDoc | null> {
  const f = await uno<{ contenido: unknown }>(`SELECT contenido FROM documentos.plantillas WHERE id = :id AND tipo = 'certificado'`, { id });
  const r = plantillaDocSchema.safeParse(f?.contenido);
  return r.success ? r.data : null;
}

/**
 * Certificado de EJEMPLO para la vista previa del diseño: paciente y números ficticios, y lo real de la clínica (logo,
 * sello, textos de Configuraciones). La firma y el sello son los del médico de quien edita, si tiene; si no, quedan vacíos.
 */
async function ejemplo(q: Quien, idi: string): Promise<PdfCert> {
  const m = await uno<{ firma: string | null; sello: string | null; forma: string | null }>(`SELECT firma, sello, sello_forma AS forma FROM clinico.medicos WHERE usuario_id = :u AND deleted_at IS NULL LIMIT 1`, { u: q.uid });
  const hoy = new Date(), vence = new Date(hoy.getTime() + 90 * 864e5), d = (x: Date) => x.toISOString().slice(0, 10);
  const r = {
    id: 0, numero_certificado: 'CERT-000123', tipo_certificado: 'buena_salud', estado: 'activo', idioma_certificado: idi, fe: `${d(hoy)} 09:30:00`, fv: d(vence), texto_personalizado: '',
    qr_token: 'ejemplo-ficticio', codigo_corto: 'EJ12-3456', sv_ta_sistolica: 120, sv_ta_diastolica: 80, sv_fc: 72, sv_resp: 16, sv_peso: 62, sv_peso_unidad: 'kg', sv_talla: 165, sv_incluir_en_pdf: true,
    pn: 'Ana María', pa: 'Ejemplo Prueba', pc: '00000000000', ps: 'F', pnac: 'Dominicana', edad: 34, pfn: '1992-03-12',
    mid: 0, mn: 'Juan', ma: 'Ficticio', ms: 'M', mesp: 'Medicina general', mexe: '000-00', mcmd: '00000', mced: '000-0000000-0',
    mfirma: m?.firma ?? null, msello: m?.sello ?? null, mforma: m?.forma ?? 'circular',
  };
  return { ...(await pdfDatos(r, q)), diseno: null };
}

export async function estadoDiseno(q: Quien, idi: string) {
  return { activo: await cfgBool('cert_diseno_nuevo', false), ejemplo: await ejemplo(q, idioma(idi)) };
}

export async function ponerDiseno(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(puede(q, 'puede_editar_certificados'));
  const activo = i.activo === true, antes = await cfgBool('cert_diseno_nuevo', false);
  await ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en, actualizado_por) VALUES ('cert_diseno_nuevo', :v, 'bool', 'certificados', now(), :u)
    ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now(), actualizado_por = :u`, { v: activo ? '1' : '0', u: q.uid });
  recargarConfig();
  if (antes !== activo) await log(q, 'diseno_certificado', `«Usar el diseño nuevo» de certificados ${activo ? 'encendido' : 'apagado'}`, p);
  return { ok: true, activo, msg: activo ? 'Los certificados nuevos saldrán con el diseño nuevo.' : 'Los certificados nuevos saldrán con el diseño de siempre.' };
}
