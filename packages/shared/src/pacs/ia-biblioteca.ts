import type { ModalidadPacs } from './catalogo.js';

/**
 * ia-inf-3 (plan-informe-pacs §C2.3): biblioteca curada que la IA consulta antes de responder y cita. Son resúmenes de
 * las guías publicadas, para orientar la redacción; no reemplazan la guía completa. Las plantillas y frases propias de la
 * clínica se suman en la API. La búsqueda es por palabras (sin acentos), sin IA y sin costo.
 */
export interface GuiaIa { id: string; titulo: string; fuente: string; modalidades: ModalidadPacs[]; claves: string[]; texto: string }

export const BIBLIOTECA_IA: GuiaIa[] = [
  { id: 'tirads', titulo: 'ACR TI-RADS · nódulo tiroideo', fuente: 'ACR TI-RADS (Tessler et al., JACR 2017)', modalidades: ['ECO'],
    claves: ['tiroides', 'tiroideo', 'nodulo', 'tirads', 'ti-rads', 'tr1', 'tr2', 'tr3', 'tr4', 'tr5', 'puncion', 'paaf'],
    texto: 'Puntos: composición (quístico o casi quístico 0, espongiforme 0, mixto 1, sólido o casi sólido 2); ecogenicidad (anecoico 0, hiper o isoecoico 1, hipoecoico 2, muy hipoecoico 3); forma (más ancho que alto 0, más alto que ancho 3); márgenes (lisos o mal definidos 0, lobulados o irregulares 2, extensión extratiroidea 3); focos ecogénicos (ninguno o colas de cometa grandes 0, macrocalcificaciones 1, calcificación periférica 2, focos puntiformes 3). TR1 = 0 puntos, TR2 = 2, TR3 = 3, TR4 = 4 a 6, TR5 = 7 o más. Punción: TR3 desde 2,5 cm, TR4 desde 1,5 cm, TR5 desde 1 cm. Seguimiento: TR3 desde 1,5 cm, TR4 desde 1 cm, TR5 desde 0,5 cm. TR1 y TR2 no requieren punción ni seguimiento.' },
  { id: 'birads', titulo: 'BI-RADS · mama', fuente: 'ACR BI-RADS Atlas, 5.ª edición (2013)', modalidades: ['ECO', 'RX', 'RMN'],
    claves: ['mama', 'mamaria', 'birads', 'bi-rads', 'mamografia', 'axila', 'nodulo'],
    texto: 'Categorías: 0 incompleto (necesita estudios adicionales); 1 negativo; 2 hallazgo benigno; 3 probablemente benigno (malignidad 2 % o menos), control a corto plazo a los 6 meses; 4 sospechoso, biopsia (4A 2–10 %, 4B 10–50 %, 4C 50–95 %); 5 altamente sugestivo de malignidad (95 % o más), biopsia; 6 malignidad comprobada por biopsia.' },
  { id: 'orads', titulo: 'O-RADS US · masa anexial', fuente: 'ACR O-RADS US v2022', modalidades: ['ECO'],
    claves: ['ovario', 'anexo', 'anexial', 'orads', 'o-rads', 'quiste', 'pelvica', 'endometrioma', 'dermoide'],
    texto: 'Categorías de riesgo: 0 incompleto; 1 normal (folículo de 3 cm o menos o cuerpo lúteo en premenopausia); 2 casi seguro benigno (menos de 1 %): quiste simple y lesiones clásicas típicas (quiste hemorrágico, dermoide, endometrioma) de menos de 10 cm; 3 bajo riesgo (1 a menos de 10 %); 4 riesgo intermedio (10 a menos de 50 %); 5 alto riesgo (50 % o más), p. ej. sólido de contornos irregulares o con ascitis o nódulos peritoneales. Asignar con la tabla completa de O-RADS según el tipo de lesión, tamaño y puntaje de color.' },
  { id: 'lirads', titulo: 'LI-RADS · hígado en pacientes de riesgo', fuente: 'ACR LI-RADS v2018 (TC/RM) y US LI-RADS v2017', modalidades: ['ECO', 'TAC', 'RMN'],
    claves: ['higado', 'hepatico', 'lirads', 'li-rads', 'cirrosis', 'chc', 'hepatocarcinoma', 'lesion focal'],
    texto: 'Solo en pacientes con riesgo de carcinoma hepatocelular (cirrosis, hepatitis B crónica). TC/RM: LR-1 definitivamente benigno, LR-2 probablemente benigno, LR-3 probabilidad intermedia, LR-4 probablemente CHC, LR-5 definitivamente CHC, LR-M probablemente maligno no específico de CHC, LR-TIV tumor en vena. Ecografía de vigilancia: US-1 negativo, US-2 subumbral (observación de menos de 10 mm), US-3 positivo (10 mm o más o trombo venoso nuevo), que requiere TC o RM multifásica.' },
  { id: 'sru-carotida', titulo: 'Estenosis carotídea (Doppler)', fuente: 'Consenso SRU 2003 (Grant et al., Radiology 2003)', modalidades: ['ECO'],
    claves: ['carotida', 'carotideo', 'estenosis', 'aci', 'doppler', 'vps', 'placa', 'sru'],
    texto: 'ACI: normal VPS menor de 125 cm/s sin placa; estenosis menor de 50 %: VPS menor de 125 cm/s con placa; 50–69 %: VPS 125–230 cm/s, VFD 40–100 cm/s, cociente VPS ACI/ACC 2–4; 70 % o más sin oclusión: VPS mayor de 230 cm/s, VFD mayor de 100 cm/s, cociente mayor de 4; casi oclusión: velocidades variables con luz muy reducida; oclusión: sin flujo detectable.' },
  { id: 'svs-venoso', titulo: 'Reflujo venoso de miembros inferiores', fuente: 'Guía SVS/AVF (Gloviczki et al., J Vasc Surg 2011)', modalidades: ['ECO'],
    claves: ['venoso', 'reflujo', 'safena', 'insuficiencia', 'varices', 'perforante', 'femoral', 'poplitea', 'svs', 'avf'],
    texto: 'Reflujo patológico: venas superficiales (safenas) y profundas de pantorrilla más de 0,5 s; venas femorales y poplítea más de 1 s; perforantes más de 0,5 s. Perforante patológica: reflujo de más de 0,5 s, diámetro de 3,5 mm o más y localización bajo una úlcera curada o abierta.' },
  { id: 'fav-kdoqi', titulo: 'Madurez de la fístula arteriovenosa', fuente: 'KDOQI 2006, «regla de los 6»', modalidades: ['ECO'],
    claves: ['fistula', 'fav', 'arteriovenosa', 'hemodialisis', 'maduracion', 'acceso vascular'],
    texto: 'A las 6 semanas, una fístula madura suele tener flujo de 600 ml/min o más, diámetro de la vena de 6 mm o más y profundidad de 6 mm o menos desde la piel.' },
  { id: 'fleischner', titulo: 'Nódulo pulmonar incidental', fuente: 'Fleischner Society 2017 (MacMahon et al., Radiology 2017)', modalidades: ['TAC', 'RX'],
    claves: ['pulmon', 'pulmonar', 'nodulo', 'fleischner', 'torax'],
    texto: 'Nódulo sólido único en mayores de 35 años sin cáncer conocido ni inmunosupresión: menor de 6 mm, sin seguimiento rutinario (TC opcional a los 12 meses si es de alto riesgo); 6–8 mm, TC a los 6–12 meses y luego a los 18–24 meses según el riesgo; mayor de 8 mm, TC a los 3 meses, PET/TC o biopsia.' },
  { id: 'bosniak', titulo: 'Quiste renal (Bosniak)', fuente: 'Bosniak v2019 (Silverman et al., Radiology 2019)', modalidades: ['TAC', 'RMN', 'ECO'],
    claves: ['renal', 'rinon', 'quiste', 'bosniak'],
    texto: 'I y II benignos, sin seguimiento; IIF probablemente benigno, seguimiento por imagen (a los 6 meses, al año y luego anual hasta 5 años); III indeterminado (malignidad cercana al 50 %) y IV probablemente maligno: valoración quirúrgica o seguimiento activo. Se clasifica con TC o RM con contraste; la ecografía describe y orienta.' },
];

const norm = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Las guías que más se parecen a la consulta (y a la modalidad del estudio); de 0 a n. */
export function buscarBiblioteca(consulta: string, modalidad: string | null, n = 3): GuiaIa[] {
  const q = norm(consulta);
  return BIBLIOTECA_IA
    .map((g) => ({ g, p: g.claves.reduce((s, c) => s + (q.includes(norm(c)) ? (c.length > 5 ? 2 : 1) : 0), 0) + (q.includes(norm(g.id)) ? 3 : 0) }))
    .filter((x) => x.p > 0 && (!modalidad || x.g.modalidades.includes(modalidad as ModalidadPacs)))
    .sort((a, b) => b.p - a.p).slice(0, n).map((x) => x.g);
}

/** Memoria del asistente («Lo que recuerdo»), de la clínica o de cada médico; se usa en cada pedido. */
export const TIPOS_MEMORIA_IA = { estilo: 'Estilo', unidades: 'Unidades', frase: 'Frase habitual', clasificacion: 'Clasificación', otro: 'Otro' } as const;
export type TipoMemoriaIa = keyof typeof TIPOS_MEMORIA_IA;
export type AmbitoMemoriaIa = 'medico' | 'clinica';
export interface MemoriaIaPacs { id: number; ambito: AmbitoMemoriaIa; tipo: TipoMemoriaIa; texto: string; origen: 'manual' | 'aprendido'; actualizado: string }
export interface ListaMemoriaIa { mias: MemoriaIaPacs[]; clinica: MemoriaIaPacs[]; puedeClinica: boolean }
/** Lo que la IA propone recordar después de un informe: nada se guarda hasta que el médico lo confirma. */
export interface CandidatoMemoriaIa { tipo: TipoMemoriaIa; texto: string }
/** Fuente que la IA consultó (guía curada, plantilla o frase de la clínica). */
export interface FuenteIaPacs { ref: string; titulo: string; fuente: string }
