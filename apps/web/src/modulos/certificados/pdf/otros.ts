import type { IdiomaInfoCert, TextosIdiomaCert } from '@ecovita/shared';
import { INCAPACIDAD_EN, PLANTILLA_EN } from '../plantillas';
import { ESPECIALIDAD_EN, ETIQUETAS, NACIONALIDAD_EN } from './diccionario';

/**
 * Idiomas creados por el usuario (francés, portugués…). Español e Inglés siguen con su lógica original; para los demás,
 * el PDF se arma igual que el inglés pero con los textos guardados del idioma (traducidos con Google al crearlo):
 * etiquetas, frases del encabezado y del pie, nacionalidades y especialidades. Las fechas salen con Intl en ese idioma.
 */
const FIJOS: IdiomaInfoCert[] = [
  { codigo: 'es', nombre: 'Español', nombre_es: 'Español', bandera: 'DO', fijo: true, textos: null },
  { codigo: 'en', nombre: 'English', nombre_es: 'Inglés', bandera: 'GB', fijo: true, textos: null },
];
let LISTA: IdiomaInfoCert[] = FIJOS;
const TEXTOS = new Map<string, TextosIdiomaCert>();

/** Se llama al cargar las opciones del módulo (lista de idiomas con sus textos). */
export function registrarIdiomas(l: IdiomaInfoCert[] | undefined) {
  if (!l?.length) return;
  LISTA = l;
  for (const x of l) if (x.textos) TEXTOS.set(x.codigo, x.textos);
}
/** El PDF trae los textos de su idioma (aunque ya no esté en la lista). */
export const registrarTextos = (codigo: string, t: TextosIdiomaCert | null | undefined) => { if (t) TEXTOS.set(codigo, t); };
export const listaIdiomas = () => LISTA;
export const infoIdioma = (codigo: string) => LISTA.find((x) => x.codigo === codigo) ?? FIJOS.find((x) => x.codigo === codigo)
  ?? { codigo, nombre: codigo.toUpperCase(), nombre_es: codigo.toUpperCase(), bandera: '', fijo: false, textos: null };
export const esFijo = (codigo: string) => codigo === 'es' || codigo === 'en';

/** Frases del encabezado y del pie (base en inglés para traducir). {N}, {X} y {FECHA} no se traducen. */
export const FRASES_EN: Record<string, string> = {
  yo: 'I,', dr: 'Dr.', dra: 'Dr.', y: 'and', portador_ced: 'holder of identification No.', exequatur: 'medical license (exequátur) No.',
  certifico: 'hereby certify that', infante: 'the infant', nino: 'the child', nina: 'the child', adolescente: 'the adolescent', sr: 'Mr.', sra: 'Ms.',
  edad: '{N} years of age', nacionalidad: 'of {X} nationality', titular_de: 'holder of', doc_ced: 'National ID No.', doc_pas: 'passport No.',
  evaluado: 'was medically evaluated during this consultation.',
  pie: "This medical certificate is issued at the interested party's request, on {FECHA}, in Santo Domingo, National District, Dominican Republic.",
  incapacidad: INCAPACIDAD_EN,
};
/** Lo que se manda al crear un idioma: todo en inglés para que el servidor lo traduzca de una vez. */
export function baseParaTraducir() {
  const etiquetas = Object.fromEntries(Object.entries(ETIQUETAS).map(([k, v]) => [k, v.en]));
  // Los diccionarios del CRM van de español a inglés: se traducen los valores en inglés (una vez cada uno)
  return { etiquetas, frases: FRASES_EN, nacionalidad: NACIONALIDAD_EN, especialidad: ESPECIALIDAD_EN, plantillas: PLANTILLA_EN };
}

export const etiquetaOtro = (k: string, i: string) => TEXTOS.get(i)?.etiquetas[k] || ETIQUETAS[k]?.en || k;
export const frase = (k: string, i: string) => TEXTOS.get(i)?.frases[k] || FRASES_EN[k] || '';
export const nacionalidadOtro = (n: string, i: string) => { const k = n.trim().toLowerCase(); return TEXTOS.get(i)?.nacionalidad[k] || NACIONALIDAD_EN[k] || n; };
export const especialidadOtro = (t: string, i: string) => { const k = t.trim().toLowerCase(); return !k ? t : TEXTOS.get(i)?.especialidad[k] || ESPECIALIDAD_EN[k] || t; };

/** Fecha larga en el idioma (22 novembre 2026, 22 de novembro de 2026…). */
export function fechaLarga(i: string, a: number, m: number, d: number) {
  try { return new Intl.DateTimeFormat(i, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(a, m - 1, d))); }
  catch { return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${a}`; }
}
export const pieOtro = (i: string, a: number, m: number, d: number) => frase('pie', i).replace('{FECHA}', fechaLarga(i, a, m, d));

interface Med { nombre?: string; apellido?: string; sexo?: string; especialidad?: string; subespecialidad?: string; cedula?: string; exequatur?: string; cmd?: string }
interface Pac { nombre?: string; apellido?: string; sexo?: string | null; edad?: number | null; nacionalidad?: string | null }
/**
 * Encabezado médico + paciente en un idioma creado: misma estructura que el inglés del CRM. `B` pone en negrita y escapa;
 * `esc` solo escapa. `doc` = documento ya formateado ('' si no va) y su tipo; `cierre` agrega «fue evaluado…» (el PDF).
 */
export function encabezadoOtro(i: string, med: Med, pac: Pac, doc: { valor: string; cedula: boolean }, esc: (v: unknown) => string, cierre: boolean) {
  const B = (x: unknown) => `<strong>${esc(x)}</strong>`, F = (k: string) => esc(frase(k, i));
  const nombreM = `${med.nombre ?? ''} ${med.apellido ?? ''}`.trim() || '[MÉDICO]', nombreP = `${pac.nombre ?? ''} ${pac.apellido ?? ''}`.trim() || '[PACIENTE]';
  const edad = Number(pac.edad) || 0, f = (pac.sexo || 'M') === 'F';
  const trat = edad > 0 && edad <= 5 ? F('infante') : edad >= 6 && edad <= 11 ? F(f ? 'nina' : 'nino') : edad >= 12 && edad <= 18 ? F('adolescente') : F(f ? 'sra' : 'sr');
  let t = `${F('yo')} ${F(med.sexo === 'F' ? 'dra' : 'dr')} ${B(nombreM)}`;
  if (med.especialidad) t += `, ${esc(especialidadOtro(med.especialidad, i))}`;
  if (med.subespecialidad) t += ` ${F('y')} ${esc(especialidadOtro(med.subespecialidad, i))}`;
  if (med.cedula) t += `, ${F('portador_ced')} ${B(med.cedula)}`;
  if (med.exequatur) t += `, ${F('exequatur')} ${B(med.exequatur)}`;
  if (med.cmd) t += `, CMD ${B(med.cmd)}`;
  t += `, ${F('certifico')} ${trat} ${B(nombreP)}`;
  if (edad) t += `, ${F('edad').replace('{N}', String(edad))}`;
  const nac = (pac.nacionalidad ?? '').trim();
  if (nac) t += `, ${esc(frase('nacionalidad', i)).replace('{X}', esc(nacionalidadOtro(nac, i)))}`;
  if (doc.valor) t += `, ${F('titular_de')} ${F(doc.cedula ? 'doc_ced' : 'doc_pas')} ${B(doc.valor)}`;
  return cierre ? `${t}, ${F('evaluado')}` : t;
}
