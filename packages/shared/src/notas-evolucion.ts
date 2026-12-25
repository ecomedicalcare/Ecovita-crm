/**
 * Notas de evolución (nota_evolucion_helpers.php del CRM + docs/plan-flujo-clinico.md, aprobado por Carlos el 21-nov-2026).
 * La nota nace de una Evaluación médica o de una Consulta de Historia clínica (F1); firmada no se edita, se corrige con
 * adenda (F2); guarda fecha y hora de la nota y de la firma (F4). Rangos de signos vitales: una sola tabla para la
 * pantalla, la API y el PDF (neRangosVitales del CRM, referencia de adultos).
 */
export type EstadoNota = 'borrador' | 'finalizado' | 'anulado';
export type EvolNota = 'mejora' | 'estable' | 'empeora';
export type OrigenNota = 'evaluacion' | 'consulta';
export type EstadoVital = 'ok' | 'aviso' | 'alto' | 'bajo' | 'critico';
export type ClaveVital = 'ta_sistolica' | 'ta_diastolica' | 'fc' | 'fr' | 'temperatura' | 'spo2' | 'peso' | 'glucemia' | 'dolor_eva';

/** Siempre 10 por página (pedido de Carlos en el CRM). */
export const NOTAS_POR_PAGINA = 10;
/** Borradores con más de estos días sin firmar se avisan (F5). */
export const DIAS_BORRADOR_VIEJO = 3;

export const ESTADOS_NOTA: Record<EstadoNota, { t: string; ico: string; tono: 'warn' | 'ok' | 'danger'; color: string }> = {
  borrador: { t: 'Borrador', ico: 'hourglass', tono: 'warn', color: '#f59e0b' },
  finalizado: { t: 'Firmada', ico: 'circle-check', tono: 'ok', color: '#10b981' },
  anulado: { t: 'Anulada', ico: 'ban', tono: 'danger', color: '#94a3b8' },
};
export const EVOLUCIONES: Record<EvolNota, { t: string; ico: string; color: string }> = {
  mejora: { t: 'Mejora', ico: 'trending-up', color: '#16a34a' },
  estable: { t: 'Estable', ico: 'minus', color: '#d97706' },
  empeora: { t: 'Empeora', ico: 'trending-down', color: '#dc2626' },
};

/** [límite superior EXCLUSIVO o null, estado, texto]; gana la primera regla que cumpla. */
type Regla = [number | null, EstadoVital, string];
export interface DefVital { label: string; corto: string; unit: string; step: number; min: number; max: number; ref: string; reglas: Regla[] }
export const VITALES: Record<ClaveVital, DefVital> = {
  ta_sistolica: { label: 'TA sistólica', corto: 'TA', unit: 'mmHg', step: 1, min: 40, max: 300, ref: '90–119',
    reglas: [[70, 'critico', 'Hipotensión severa'], [90, 'bajo', 'Hipotensión'], [120, 'ok', 'Normal'], [130, 'aviso', 'Elevada'], [140, 'alto', 'HTA grado 1'], [180, 'alto', 'HTA grado 2'], [null, 'critico', 'Crisis hipertensiva']] },
  ta_diastolica: { label: 'TA diastólica', corto: 'TAD', unit: 'mmHg', step: 1, min: 20, max: 200, ref: '60–79',
    reglas: [[50, 'critico', 'Muy baja'], [60, 'bajo', 'Baja'], [80, 'ok', 'Normal'], [90, 'aviso', 'Elevada'], [120, 'alto', 'HTA'], [null, 'critico', 'Crisis hipertensiva']] },
  fc: { label: 'Frecuencia cardíaca', corto: 'FC', unit: 'lpm', step: 1, min: 20, max: 300, ref: '60–100',
    reglas: [[40, 'critico', 'Bradicardia severa'], [60, 'bajo', 'Bradicardia'], [101, 'ok', 'Normal'], [121, 'alto', 'Taquicardia'], [null, 'critico', 'Taquicardia marcada']] },
  fr: { label: 'Frecuencia respiratoria', corto: 'FR', unit: 'rpm', step: 1, min: 4, max: 80, ref: '12–20',
    reglas: [[8, 'critico', 'Bradipnea severa'], [12, 'bajo', 'Bradipnea'], [21, 'ok', 'Normal'], [30, 'alto', 'Taquipnea'], [null, 'critico', 'Taquipnea marcada']] },
  temperatura: { label: 'Temperatura', corto: 'T', unit: '°C', step: 0.1, min: 30, max: 45, ref: '36.1–37.2',
    reglas: [[35, 'critico', 'Hipotermia'], [36, 'bajo', 'Temperatura baja'], [37.3, 'ok', 'Normal'], [38, 'aviso', 'Febrícula'], [39.5, 'alto', 'Fiebre'], [null, 'critico', 'Fiebre alta']] },
  spo2: { label: 'Saturación de O₂', corto: 'SpO₂', unit: '%', step: 1, min: 30, max: 100, ref: '≥ 95',
    reglas: [[90, 'critico', 'Hipoxemia'], [95, 'bajo', 'Saturación baja'], [null, 'ok', 'Normal']] },
  peso: { label: 'Peso', corto: 'Peso', unit: 'kg', step: 0.1, min: 0.5, max: 500, ref: '—', reglas: [] },
  glucemia: { label: 'Glucemia', corto: 'Gluc.', unit: 'mg/dL', step: 0.1, min: 10, max: 1000, ref: '70–99 (ayunas)',
    reglas: [[54, 'critico', 'Hipoglucemia severa'], [70, 'bajo', 'Hipoglucemia'], [100, 'ok', 'Normal'], [126, 'aviso', 'Elevada'], [250, 'alto', 'Hiperglucemia'], [null, 'critico', 'Hiperglucemia severa']] },
  dolor_eva: { label: 'Dolor (EVA 0–10)', corto: 'EVA', unit: '/10', step: 1, min: 0, max: 10, ref: '0 = sin dolor',
    reglas: [[1, 'ok', 'Sin dolor'], [4, 'aviso', 'Dolor leve'], [7, 'alto', 'Dolor moderado'], [null, 'critico', 'Dolor severo']] },
};
export const CLAVES_VITALES = Object.keys(VITALES) as ClaveVital[];

/** neEvaluarVital: estado y texto de un valor, o null si no hay valor o no tiene rangos. */
export function evaluarVital(k: ClaveVital, v: number | string | null | undefined): { estado: EstadoVital; texto: string } | null {
  if (v == null || v === '' || !Number.isFinite(Number(v))) return null;
  const n = Number(v);
  for (const [lim, estado, texto] of VITALES[k].reglas) if (lim === null || n < lim) return { estado, texto };
  return null;
}
const PESO: EstadoVital[] = ['critico', 'alto', 'aviso', 'bajo', 'ok'];
/** La peor de las dos de la TA (para el chip «TA 150/95»). */
export function peorTa(s: number | null, d: number | null) {
  const a = evaluarVital('ta_sistolica', s), b = evaluarVital('ta_diastolica', d);
  return PESO.map((e) => [a, b].find((x) => x?.estado === e)).find(Boolean) ?? null;
}
/** Valor posible, redondeado a la precisión de su signo; vacío o fuera de lo posible = null (antes de esto, `revisarVitales`). */
export function vitalEnRango(k: ClaveVital, v: unknown): number | null {
  if (v == null || v === '' || !Number.isFinite(Number(v))) return null;
  const d = VITALES[k], n = Number(v);
  if (n < d.min || n > d.max) return null;
  return d.step < 1 ? Math.round(n * 10) / 10 : Math.round(n);
}
type Escritos = Partial<Record<ClaveVital, number | string | null>>;
const hay = (v: unknown) => v != null && v !== '';
/**
 * Lo que no se puede guardar, con su campo (25-dic-2026): la pantalla y la API revisan igual. Antes, una temperatura de 380
 * se interpretaba como «Fiebre alta» y al guardar desaparecía sin avisar. Con `completa` (al firmar) también se exige la
 * presión entera: con una sola cifra no salía en el PDF.
 */
export function revisarVitales(v: Escritos, completa = false): { campo: ClaveVital; mensaje: string }[] {
  const out: { campo: ClaveVital; mensaje: string }[] = [];
  for (const k of CLAVES_VITALES) {
    const d = VITALES[k], n = Number(v[k]);
    if (hay(v[k]) && !(n >= d.min && n <= d.max)) out.push({ campo: k, mensaje: `${d.label}: ${v[k]} está fuera de lo posible (${d.min} a ${d.max}${d.unit.startsWith('/') ? '' : ` ${d.unit}`}).` });
  }
  const s = v.ta_sistolica, d = v.ta_diastolica;
  if (completa && hay(s) !== hay(d)) out.push({ campo: hay(s) ? 'ta_diastolica' : 'ta_sistolica', mensaje: `Falta la presión ${hay(s) ? 'diastólica' : 'sistólica'}: complétala o borra la otra.` });
  if (completa && hay(s) && hay(d) && Number(s) <= Number(d)) out.push({ campo: 'ta_sistolica', mensaje: `La presión sistólica (${s}) debe ser mayor que la diastólica (${d}).` });
  return out;
}
/** Lo anormal para leerlo antes de firmar: «Temperatura 39.8 °C (Fiebre alta)». El peso no tiene rango. */
export function vitalesAnormales(v: Escritos): string[] {
  return CLAVES_VITALES.flatMap((k) => { const r = evaluarVital(k, v[k]); return r && r.estado !== 'ok' ? [`${VITALES[k].label} ${v[k]}${VITALES[k].unit.startsWith('/') ? '' : ' '}${VITALES[k].unit} (${r.texto.replace(/^[A-ZÁÉÍÓÚ](?![A-ZÁÉÍÓÚ])/, (x) => x.toLowerCase())})`] : []; });
}
/** ¿La edad escrita («9 años», «8 meses», «12 días») es de un menor? Los rangos son de adultos. */
export const edadMenor = (edad: string) => /\b(mes|meses|día|días)\b/.test(edad) || (/\baños?\b/.test(edad) && parseInt(edad, 10) < 18);

/** Filtros de la lista (en la URL). `adj` = solo con estudios. */
export interface FiltrosNotas { q: string; estado: '' | EstadoNota; evol: '' | EvolNota; medico: number; desde: string; hasta: string; orden: OrdenNotas; adj: boolean; origen: '' | OrigenNota }
export type OrdenNotas = 'fecha_desc' | 'fecha_asc' | 'paciente_asc' | 'codigo_asc';
export const FILTROS_NOTAS0: FiltrosNotas = { q: '', estado: '', evol: '', medico: 0, desde: '', hasta: '', orden: 'fecha_desc', adj: false, origen: '' };

export interface VitalesNota { ta: string; ta_s: number | null; ta_d: number | null; fc: number | null; spo2: number | null; temperatura: number | null }
export interface NotaFila {
  id: number; codigo: string; origen: OrigenNota; evaluacion_id: number | null; consulta_id: number | null; origen_codigo: string;
  fecha: string; hora: string | null; estado: EstadoNota; evolucion: EvolNota | null; firmado_en: string | null;
  paciente: { id: number; nombre: string; edad: string; sexo: string; documento: string };
  medico: { nombre: string; sexo: string; especialidad: string; cmd: string } | null; redacto: string;
  vitales: VitalesNota; estudios: number; extracto: string; motivo_anulacion: string; adendas: number; viejo: boolean;
  /** Id de la nota en el CRM (las migradas); las creadas en Ecognia no tienen, y su PDF llega en notas-3. */
  legacy_id: number | null;
}
export interface PaginaNotas {
  items: NotaFila[]; total: number; page: number; pages: number; desde_n: number; hasta_n: number;
  conteo: Record<'todos' | EstadoNota, number>; conteo_evol: Record<EvolNota, number>;
}
export type PeriodoNotas = '30d' | '6m' | '12m';
export interface StatsNotas {
  periodo: PeriodoNotas; total: number; estados: Record<EstadoNota, number>;
  kpi: { hoy: number; ayer: number; mes: number; mes_ant: number; con_adj: number; pacientes: number; viejos: number };
  spark: number[]; serie: { labels: string[]; finalizado: number[]; borrador: number[]; anulado: number[] };
  por_evol: Record<EvolNota | 'sin_dato', number>; evol_serie: { labels: string[] } & Record<EvolNota, number[]>;
  por_medico: { nombre: string; c: number }[];
}
export interface OpcionesNotas {
  medicos: { id: number; nombre: string }[];
  perm: { crear: boolean; eliminar: boolean; evaluaciones: boolean; historia: boolean; pacientes: boolean };
}
/** Resultado del buscador de «Nueva nota»: evaluaciones finalizadas y consultas de Historia clínica (F1). */
export interface OrigenBusca { origen: OrigenNota; id: number; codigo: string; paciente: string; documento: string; fecha: string; detalle: string }
