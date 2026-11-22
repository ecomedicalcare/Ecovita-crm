import type { IdiomaCert, MedicoCert, OpcionesCert, PacienteCert, TipoCert } from '@ecovita/shared';
import { INCAPACIDAD_EN, INCAPACIDAD_ES, PLANTILLA_EN, PLANTILLA_ES } from '../plantillas';
import { cedulaRD } from '../util';
import { encabezadoOtro, esFijo, frase, pieOtro } from '../pdf/otros';

/**
 * Texto del modal de 3 zonas (certificados-funciones.js, sin cambiar la redacción): _getPlantilla, _cuerpoParaTipo,
 * _generarEncabezado[EN], _generarPie[EN] y _ensamblarTextoFinal. El HTML del encabezado se escapa (el CRM no lo hacía).
 */
type Pac = Partial<PacienteCert> | null;
type Med = Partial<MedicoCert> | null;
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const letraSexo = (p: Pac) => ((p?.sexo || 'M') === 'F' ? 'a' : 'o');

export function clasificacionEdad(edad: unknown, sexo: string | null | undefined) {
  const e = parseInt(String(edad ?? ''), 10) || 0, f = (sexo || 'M') === 'F';
  if (e > 0 && e <= 5) return 'la infante';
  if (e >= 6 && e <= 11) return f ? 'la niña' : 'el niño';
  if (e >= 12 && e <= 18) return f ? 'la adolescente' : 'el adolescente';
  return f ? 'la señora' : 'el señor';
}

/** Plantilla del tipo: la de Configuraciones (> 10 letras) o la fija, con género y datos del paciente resueltos. */
export function plantilla(tipo: TipoCert, s: 'a' | 'o', idioma: IdiomaCert, bd: OpcionesCert['plantillas'], pac: Pac) {
  const deBd = bd[idioma]?.[tipo];
  const base = deBd && deBd.trim().length > 10 ? deBd : (idioma === 'es' ? PLANTILLA_ES : PLANTILLA_EN)[tipo] ?? '';
  const nombre = `${pac?.nombre ?? ''} ${pac?.apellido ?? ''}`.trim();
  return base.replace(/§S§/g, s).replace(/\[N\]/g, s).replace(/\[NOMBRE\]/g, nombre || '[NOMBRE]').replace(/\[ARTÍCULO\]/g, s === 'a' ? 'la' : 'el')
    .replace(/\[TRATAMIENTO\]/g, clasificacionEdad(pac?.edad, pac?.sexo)).replace(/apto\/a/g, `apt${s}`).replace(/apta\/o/g, `apt${s}`)
    .replace(/orientado\/a/gi, `orientad${s}`).replace(/portador\/a/gi, s === 'a' ? 'portadora' : 'portador').replace(/apta/g, `apt${s}`);
}
/** Laboral con «incapacidad / reposo» usa su cuerpo propio. */
export function cuerpoParaTipo(tipo: TipoCert, s: 'a' | 'o', idioma: IdiomaCert, incap: boolean, bd: OpcionesCert['plantillas'], pac: Pac) {
  if (tipo === 'laboral' && incap) return idioma === 'es' ? INCAPACIDAD_ES.replace(/§S§/g, s) : idioma === 'en' ? INCAPACIDAD_EN : frase('incapacidad', idioma);
  return plantilla(tipo, s, idioma, bd, pac);
}

export function encabezado(m: Med, p: Pac, tipo: TipoCert, idioma: IdiomaCert) {
  const med = m ?? {}, pac = p ?? {};
  const medNombre = `${med.nombre || '[MÉDICO]'}${med.apellido ? ` ${med.apellido}` : ''}`;
  const pacNombre = `${pac.nombre || '[PACIENTE]'}${pac.apellido ? ` ${pac.apellido}` : ''}`;
  const edad = parseInt(String(pac.edad ?? ''), 10) || 0, B = (x: unknown) => `<strong>${esc(x)}</strong>`;
  if (!esFijo(idioma)) return encabezadoOtro(idioma, med, pac, { valor: pac.cedula ? cedulaRD(pac.cedula) : pac.pasaporte || '', cedula: !!pac.cedula }, esc, false);
  if (idioma === 'en') {
    const f = (pac.sexo || 'M') === 'F';
    const trat = edad > 0 && edad <= 5 ? 'the infant' : edad >= 6 && edad <= 11 ? 'the child' : edad >= 12 && edad <= 18 ? 'the adolescent' : f ? 'Ms.' : 'Mr.';
    const doc = pac.cedula ? cedulaRD(pac.cedula) : pac.pasaporte || '';
    let t = `I, Dr. ${B(medNombre)}`;
    if (med.especialidad) t += `, ${esc(med.especialidad)}`;
    if (med.subespecialidad) t += ` and ${esc(med.subespecialidad)}`;
    if (med.cedula) t += `, holder of identification No. ${B(med.cedula)}`;
    if (med.exequatur) t += `, medical license (exequátur) No. ${B(med.exequatur)}`;
    if (med.cmd) t += `, CMD ${B(med.cmd)}`;
    t += `, hereby certify that ${trat} ${B(pacNombre)}`;
    if (pac.edad) t += `, ${B(`${pac.edad} years`)} of age`;
    if (pac.nacionalidad) t += `, of ${B(pac.nacionalidad)} nationality`;
    if (doc && doc !== '—') t += `, holder of ${pac.cedula ? 'National ID No.' : 'passport No.'} ${B(doc)}`;
    return t;
  }
  const doc = tipo === 'escolar' && edad > 0 && edad <= 18 ? '' : pac.cedula ? cedulaRD(pac.cedula) : pac.pasaporte || '';
  let t = `Yo ${med.sexo === 'F' ? 'Dra.' : 'Dr.'} ${B(medNombre)}`;
  if (med.especialidad) t += `, ${esc(med.especialidad)}`;
  if (med.subespecialidad) t += ` y ${esc(med.subespecialidad)}`;
  if (med.cedula) t += `, ${med.sexo === 'F' ? 'portadora' : 'portador'} de la cédula de identidad: ${B(med.cedula)}`;
  if (med.exequatur) t += `, número de exequátur ${B(med.exequatur)}`;
  if (med.cmd) t += `, CMD ${B(med.cmd)}`;
  t += `, a través de la presente certificación, hago constar que ${clasificacionEdad(edad, pac.sexo)} ${B(pacNombre)}`;
  if (pac.edad) t += `, de ${B(`${pac.edad} años`)} de edad`;
  if (pac.nacionalidad) t += `, de Nacionalidad ${B(pac.nacionalidad)}`;
  if (doc && doc !== '—') t += `, ${(pac.sexo || 'M') === 'F' ? 'portadora' : 'portador'} de ${pac.cedula ? 'la cédula de identidad y electoral No.' : 'pasaporte No.'} ${B(doc)}`;
  return t;
}

const MES_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MES_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function pie(idioma: IdiomaCert) {
  const h = new Date();
  if (!esFijo(idioma)) return pieOtro(idioma, h.getFullYear(), h.getMonth() + 1, h.getDate());
  return idioma === 'en'
    ? `This medical certificate is issued at the interested party's request, on ${MES_EN[h.getMonth()]} ${h.getDate()}, ${h.getFullYear()}, in Santo Domingo, National District, Dominican Republic.`
    : `Este certificado médico se expide por la parte interesada, el día ${String(h.getDate()).padStart(2, '0')} de ${MES_ES[h.getMonth()]} del año ${h.getFullYear()}.`;
}

const limpiar = (s: string) => s.replace(/\[(?:ENC_EDITABLE|NO_PAC_TABLE)\](?:\r?\n|\r)?/gi, '').replace(/\n{3,}/g, '\n\n').trim();
/** Texto que se guarda: el cuerpo (el encabezado se arma solo en el PDF) con [NO_PAC_TABLE] si no va la tabla del paciente. */
export const textoFinal = (cuerpo: string, tablaPac: boolean) => `${tablaPac ? '' : '[NO_PAC_TABLE]\n'}${limpiar(cuerpo)}`;
/** Al editar: quita el encabezado viejo ([ENC_EDITABLE]) y [NO_PAC_TABLE] (desmarca la tabla). */
export function desarmar(texto: string): { cuerpo: string; tablaPac: boolean } {
  let c = texto.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (c.includes('[ENC_EDITABLE]')) {
    c = c.replace(/\[ENC_EDITABLE\]\n?/, '');
    const i = c.indexOf('\n\n');
    if (i !== -1 && i < 500) c = c.substring(i + 2).trim();
  }
  const tablaPac = !c.includes('[NO_PAC_TABLE]');
  return { cuerpo: c.replace(/\[NO_PAC_TABLE\]\n?/, ''), tablaPac };
}

/** IMC y clasificación OMS (imcClasOMS / imcColor). */
export function imcOms(imc: number, edad: number) {
  if (edad > 0 && edad < 18) return imc < 16 ? 'Bajo peso severo' : imc < 18.5 ? 'Bajo peso' : imc < 25 ? 'Normal' : imc < 30 ? 'Sobrepeso' : 'Obesidad';
  return imc < 18.5 ? 'Bajo peso' : imc < 25 ? 'Normal' : imc < 30 ? 'Sobrepeso' : imc < 35 ? 'Obesidad grado I' : imc < 40 ? 'Obesidad grado II' : 'Obesidad grado III';
}
export const imcColor = (c: string) => (c.includes('Normal') ? '#166534' : c.includes('Bajo') ? '#92400e' : c.includes('Sobrepeso') ? '#b45309' : c.includes('Obesidad') ? '#991b1b' : '#374151');
