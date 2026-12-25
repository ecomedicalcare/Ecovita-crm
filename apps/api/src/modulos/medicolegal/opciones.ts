import { cfgTexto } from '../acceso/config';
import { imgPara } from '../docmed/archivo';

/**
 * Opciones del módulo (dlOpcionesDef / dlOpciones · Configuraciones › Documentos legales) ya validadas, datos de la clínica,
 * del director y del sello legal.
 */
const DEF = {
  dl_mayoria_edad: 18, dl_rep_menor: 1, dl_rep_cedula_req: 0, dl_testigo: 'opcional', dl_medico_req: 0,
  dl_k_bienvenida: 'Este documento es para usted. Léalo con calma: puede agrandar la letra o escucharlo en voz alta.',
  dl_k_despedida: 'Por favor, devuelva el dispositivo al personal.', dl_k_voz: 1, dl_k_letra: 100, dl_k_lectura_min: 0, dl_k_salida_seg: 2,
  dl_pdf_color: '#0891b2', dl_pdf_papel: 'Letter', dl_pdf_qr: 1, dl_pdf_huella: 1, dl_pdf_ip: 1, dl_pdf_lectura: 1,
  dl_pdf_pie: 'Documento firmado electrónicamente. La firma, la fecha y la huella SHA-256 quedan registradas y pueden verificarse con el código QR. La información de salud es confidencial y se trata conforme a la Ley 172-13 de protección de datos personales.',
  dl_correo_asunto: 'Su {documento} · {clinica}',
  dl_correo_mensaje: 'Le enviamos adjunto su documento «{documento}» en formato PDF.\nGuárdelo en un lugar seguro: contiene información personal y de salud.',
  dl_pend_dias: 3,
};
export type OpcionesDl = { [K in keyof typeof DEF]: (typeof DEF)[K] extends number ? number : string };
const entre = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export async function opcionesDl(): Promise<OpcionesDl> {
  const o = {} as Record<string, string | number>;
  for (const [k, d] of Object.entries(DEF)) {
    const v = await cfgTexto(k, '\u0000');
    if (typeof d === 'number') o[k] = v === '\u0000' || v.trim() === '' || Number.isNaN(Number(v)) ? d : Math.trunc(Number(v));
    else if (k === 'dl_pdf_pie') o[k] = v === '\u0000' ? d : v.trim(); // la nota legal puede quedar vacía a propósito
    else o[k] = v === '\u0000' || v.trim() === '' ? d : v;
  }
  const r = o as OpcionesDl;
  r.dl_mayoria_edad = entre(r.dl_mayoria_edad, 14, 21);
  r.dl_k_letra = [100, 115, 130].includes(r.dl_k_letra) ? r.dl_k_letra : 100;
  r.dl_k_lectura_min = entre(r.dl_k_lectura_min, 0, 600);
  r.dl_k_salida_seg = entre(r.dl_k_salida_seg, 1, 5);
  r.dl_pend_dias = entre(r.dl_pend_dias, 1, 60);
  if (!['opcional', 'obligatorio', 'oculto'].includes(r.dl_testigo)) r.dl_testigo = 'opcional';
  if (!['Letter', 'A4', 'Legal'].includes(r.dl_pdf_papel)) r.dl_pdf_papel = 'Letter';
  r.dl_pdf_color = /^#[0-9a-fA-F]{6}$/.test(r.dl_pdf_color) ? r.dl_pdf_color.toLowerCase() : '#0891b2';
  return r;
}

export async function clinicaDl() {
  const t = (k: string, d = '') => cfgTexto(k, d);
  const mmSello = Number(await t('clinic_sello_legal_mm', '44')) || 44;
  return {
    nombre: await t('clinic_name', 'Ecognia'), comercial: await t('clinic_nombre_com'), eslogan: await t('clinic_slogan'),
    direccion: await t('clinic_address'), telefono: await t('clinic_phone'), whatsapp: await t('clinic_whatsapp'), rnc: await t('clinic_rnc'),
    email: await t('clinic_email'), web: await t('clinic_website'), logo: (await imgPara(await t('clinic_logo_path'))) || '', // sin logo, sin imagen (no una ruta de fábrica que no existe; BTN-2)
    director: { nombre: await t('clinic_director'), cargo: (await t('clinic_director_cargo')) || 'Director Médico', cmd: await t('clinic_director_cmd'),
      firma: (await imgPara(await t('clinic_director_firma_path'))) || null },
    sello: { mostrar: !['0', '', 'false', 'off', 'no'].includes((await t('clinic_sello_legal_mostrar', '1')).toLowerCase()),
      mm: mmSello >= 20 && mmSello <= 55 ? mmSello : 44, ruta: (await imgPara(await t('clinic_sello_path'))) || null },
  };
}

/** Los ajustes del PDF que viajan con cada documento (y con el de ejemplo del diseño de la hoja). */
export const cfgPdf = (o: Awaited<ReturnType<typeof opcionesDl>>) => ({ color: o.dl_pdf_color, papel: o.dl_pdf_papel as 'Letter' | 'A4' | 'Legal', qr: !!o.dl_pdf_qr,
  huella: !!o.dl_pdf_huella, ip: !!o.dl_pdf_ip, lectura: !!o.dl_pdf_lectura, testigo: o.dl_testigo, pie: o.dl_pdf_pie });
