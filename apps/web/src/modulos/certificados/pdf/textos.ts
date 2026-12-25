import type { IdiomaCert, PdfCert } from '@ecovita/shared';
import { ESPECIALIDAD_EN, ETIQUETAS, NACIONALIDAD_EN } from './diccionario';
import { encabezadoOtro, esFijo, especialidadOtro, etiquetaOtro, pieOtro } from './otros';

/**
 * Textos del PDF: encabezado auto-generado (médico + paciente),
 * cuerpo guardado (con [NOMBRE] [ARTÍCULO] [TRATAMIENTO]), pie de fecha y observaciones. La rama 'es' es la lógica original
 * sin cambiar una coma; 'en' usa encabezadoCertEN / pieCertEN.
 */
export const h = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
export const etq = (k: string, i: IdiomaCert) => (esFijo(i) ? ETIQUETAS[k]?.[i as 'es' | 'en'] ?? ETIQUETAS[k]?.es ?? k : etiquetaOtro(k, i));
/** Sin emojis (mPDF no trae fuente de emoji: salía «□»). */
export const sinEmoji = (s: string) => s.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '').trim();
export const cedulaRD = (doc: string) => { const d = doc.replace(/\D/g, ''); return d.length === 11 ? `${d.slice(0, 3)}-${d.slice(3, 10)}-${d.slice(10)}` : doc; };
export const tratamiento = (sexo: string | null, edad: number) => {
  const f = sexo === 'F';
  if (edad > 0 && edad <= 5) return 'la infante';
  if (edad >= 6 && edad <= 11) return f ? 'la niña' : 'el niño';
  if (edad >= 12 && edad <= 18) return f ? 'la adolescente' : 'el adolescente';
  return f ? 'la señora' : 'el señor';
};
export const articulo = (sexo: string | null) => (sexo === 'F' ? 'la' : 'el');
export const nacionalidadEn = (n: string) => NACIONALIDAD_EN[n.trim().toLowerCase()] ?? n;
export const especialidad = (t: string, i: IdiomaCert) => (!t.trim() || i === 'es' ? t : i === 'en' ? ESPECIALIDAD_EN[t.trim().toLowerCase()] ?? t : especialidadOtro(t, i));
const MESES_ES = ['', 'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MESES_EN = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dos = (n: number) => String(n).padStart(2, '0');
/** 'YYYY-MM-DD…' → partes locales sin desfases de zona. */
export const partes = (f: string) => { const [a, m, d] = f.slice(0, 10).split('-').map(Number); const hh = Number(f.slice(11, 13)) || 0, mi = Number(f.slice(14, 16)) || 0; return { a: a!, m: m!, d: d!, hh, mi }; };
export const dmy = (f: string | null) => { if (!f) return ''; const p = partes(f); return `${dos(p.d)}/${dos(p.m)}/${p.a}`; };
export const dmyHm = (f: string) => { const p = partes(f); return `${dos(p.d)}/${dos(p.m)}/${p.a} ${dos(p.hh)}:${dos(p.mi)}`; };
export const mdy = (f: string | null) => { if (!f) return '---'; const p = partes(f); return `${dos(p.m)}/${dos(p.d)}/${p.a}`; };
/** Días que faltan para el vencimiento (ceil, como el CRM). */
export const diasRestantes = (venc: string | null) => {
  if (!venc) return null;
  const p = partes(venc), hoy = new Date();
  return Math.ceil((Date.UTC(p.a, p.m - 1, p.d) - Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())) / 864e5);
};
const nl2br = (s: string) => s.replace(/\r\n|\r|\n/g, '<br />\n');

const PIE_ES: Partial<Record<PdfCert['tipo'], string>> = { licencia: 'Esta licencia médica se expide a solicitud de la parte interesada', asistencia: 'Esta constancia se expide a solicitud de la parte interesada' };

/** Texto completo del certificado (encabezado + cuerpo + pie + observaciones), ya en HTML. */
export function textoCertificado(c: PdfCert): { html: string; tablaPac: boolean; docValor: string } {
  const i = c.idioma, p = c.paciente, m = c.medico;
  const nombre = `${p.nombre} ${p.apellido}`.trim(), edad = p.edad ?? 0, esF = p.sexo === 'F';
  let docValor = p.cedula ? cedulaRD(p.cedula) : p.pasaporte ?? '';
  if (c.tipo === 'escolar' && edad > 0 && edad <= 18) docValor = ''; // menores sin documento en texto (solo escolar)
  const medNombre = `${m.nombre} ${m.apellido}`.trim();
  let enc: string, pie: string;
  const e = partes(c.fecha_emision);
  if (i === 'es') {
    const medTit = m.sexo === 'F' ? 'Dra.' : 'Dr.', medPort = m.sexo === 'F' ? 'portadora' : 'portador';
    enc = `Yo ${medTit} <strong>${h(medNombre)}</strong>${m.especialidad ? `, ${h(m.especialidad)}` : ''}${m.subespecialidad ? ` y ${h(m.subespecialidad)}` : ''}`
      + `${m.cedula ? `, ${medPort} de la cédula de identidad: <strong>${h(m.cedula)}</strong>` : ''}${m.exequatur ? `, número de exequátur <strong>${h(m.exequatur)}</strong>` : ''}`
      + `${m.cmd ? `, CMD <strong>${h(m.cmd)}</strong>` : ''}, a través de la presente certificación, hago constar que `;
    const fue = esF ? 'fue evaluada' : 'fue evaluado', port = esF ? 'portadora' : 'portador', nac = (p.nacionalidad ?? '').trim();
    const docLbl = p.cedula ? 'la cédula de identidad y electoral No.' : 'pasaporte No.';
    enc += `${tratamiento(p.sexo, edad)} <strong>${h(nombre)}</strong>${p.edad ? `, de ${p.edad} años de edad` : ''}${nac ? `, de Nacionalidad <strong>${h(nac)}</strong>` : ''}`
      + (docValor ? `, ${port} de ${docLbl} <strong>${h(docValor)}</strong>, ${fue} médicamente en esta consulta.` : `, ${fue} médicamente en esta consulta.`);
    pie = `${PIE_ES[c.tipo] ?? 'Este certificado médico se expide por la parte interesada'}, el día ${dos(e.d)} de ${MESES_ES[e.m]} del año ${e.a}. Santo Domingo, Distrito Nacional, Rep Dom.`;
  } else if (!esFijo(i)) { // idioma creado por el usuario: misma estructura que el inglés, con sus textos
    enc = `${encabezadoOtro(i, m, p, { valor: docValor, cedula: !!p.cedula }, h, true)} `;
    pie = pieOtro(i, e.a, e.m, e.d);
  } else {
    const esp = especialidad(m.especialidad, 'en'), sub = especialidad(m.subespecialidad, 'en');
    enc = `I, Dr. <strong>${h(medNombre)}</strong>${esp ? `, ${h(esp)}` : ''}${sub ? ` and ${h(sub)}` : ''}${m.cedula ? `, holder of identification No. <strong>${h(m.cedula)}</strong>` : ''}`
      + `${m.exequatur ? `, medical license (exequátur) No. <strong>${h(m.exequatur)}</strong>` : ''}${m.cmd ? `, CMD <strong>${h(m.cmd)}</strong>` : ''}, hereby certify that `;
    const trat = edad > 0 && edad <= 5 ? 'the infant' : edad >= 6 && edad <= 11 ? 'the child' : edad >= 12 && edad <= 18 ? 'the adolescent' : esF ? 'Ms.' : 'Mr.';
    const nac = nacionalidadEn((p.nacionalidad ?? '').trim()), lbl = p.cedula ? 'National ID No.' : 'passport No.';
    enc += `${trat} <strong>${h(nombre)}</strong>${p.edad ? `, ${p.edad} years of age` : ''}${nac ? `, of ${h(nac)} nationality` : ''}`
      + (docValor ? `, holder of ${lbl} <strong>${h(docValor)}</strong>, was medically evaluated during this consultation.` : ', was medically evaluated during this consultation.');
    pie = `This ${c.tipo === 'licencia' ? 'medical leave certificate' : c.tipo === 'asistencia' ? 'certificate of attendance' : 'medical certificate'} is issued at the interested party's request, on ${MESES_EN[e.m]} ${e.d}, ${e.a}, in Santo Domingo, National District, Dominican Republic.`;
  }
  // Cuerpo guardado: sin marcadores viejos; [NO_PAC_TABLE] quita la tabla de datos del paciente
  let t = c.texto_personalizado ?? '';
  const tenia = t.includes('[ENC_EDITABLE]');
  t = t.replace(/\[ENC_EDITABLE\][\r\n]?/, '');
  const sep = t.indexOf('\n\n');
  if (tenia && sep !== -1 && sep < 500) t = t.slice(sep + 2);
  let tablaPac = true;
  if (t.includes('[NO_PAC_TABLE]')) { tablaPac = false; t = t.replace(/\[NO_PAC_TABLE\][\r\n]?/, ''); }
  t = t.replaceAll('[NOMBRE]', nombre).replaceAll('[ARTÍCULO]', articulo(p.sexo)).replaceAll('[TRATAMIENTO]', tratamiento(p.sexo, edad));
  const cuerpo = t.trim() || respaldo(c);
  const para = c.dirigido_a?.trim() ? `<strong>${h(etq('dirigido_a', i))} ${h(c.dirigido_a.trim())}</strong>\n\n` : '';
  let html = `${para}${enc}\n\n${h(cuerpo)}\n\n${h(pie)}`;
  if (c.observaciones) html += `\n\n${h(etq('observaciones', i))} ${h(c.observaciones)}`;
  return { html: nl2br(html), tablaPac, docValor };
}

/** Cuerpo de respaldo (certificados viejos sin texto guardado), igual al CRM. */
function respaldo(c: PdfCert) {
  const l = c.paciente.sexo === 'F' ? 'a' : 'o';
  if (c.idioma !== 'es') return ({
    escolar: 'is in suitable condition to return to school and academic activities.',
    laboral: `requires medical leave from ${mdy(c.fecha_inicio)} to ${mdy(c.fecha_fin)} due to ${c.diagnostico || 'a medical diagnosis'}.`,
    academico: 'is in suitable condition to return to university academic and professional training activities, with no medical restrictions or physical or mental impairments limiting full development.',
    viaje: 'is fit to travel under current health conditions.',
    aptitud_fisica: 'is oriented in all three spheres of consciousness, with no known morbid history, no infectious disease, no allergies, no surgical history, vaccinations up to date, normal weight and blood pressure within normal parameters, and is therefore able to carry out any physical and/or academic activities for personal, emotional and professional development.',
    buena_salud: 'is in good general health as of the date of this evaluation.',
  } as Record<string, string>)[c.tipo] ?? '';
  return ({
    escolar: 'se encuentra en condiciones de reintegrarse a sus actividades escolares y académicas.',
    laboral: `requiere reposo médico laboral desde ${c.fecha_inicio ? dmy(c.fecha_inicio) : '---'} hasta ${c.fecha_fin ? dmy(c.fecha_fin) : '---'} por ${c.diagnostico || 'diagnóstico médico'}.`,
    academico: 'se encuentra en condiciones de reintegrarse a sus actividades académicas universitarias y de formación profesional, sin restricciones médicas ni impedimentos físicos o mentales que limiten su pleno desarrollo.',
    viaje: `se encuentra apt${l} para viajar en las condiciones actuales de salud.`,
    aptitud_fisica: `se encuentra orientad${l} en las tres esferas del sensorio, y no cuenta con antecedentes mórbidos conocidos, ni enfermedad infecto-contagiosa, ni alérgicos, ni quirúrgicos, todas sus vacunas al día, peso normal y tensión arterial dentro de los parámetros normales, por lo que puede realizar actividades físicas y/o académicas que desee para su desarrollo físico, emocional y profesional.`,
    buena_salud: 'se encuentra en buen estado de salud al momento de la evaluación.',
  } as Record<string, string>)[c.tipo] ?? '';
}
