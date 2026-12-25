/**
 * Signos vitales: UNA sola tabla para todo Ecognia (plan del flujo clínico sin duplicados, fcu-1; Carlos aprobó N1–N4 el
 * 25-dic-2026). Antes había tres con reglas distintas: Historia (`SIGNOS` de historia.ts, normal hasta 139 mmHg), Notas
 * (`VITALES` de notas-evolucion.ts, «Elevada» desde 120) y Evaluación (`UMBRALES_EVAL`, editables). Una misma presión
 * de 125 salía «normal» en un módulo y «elevada» en otro. Esta tabla las reemplaza; los módulos pasan a ella en fcu-1.
 *
 * - `min`/`max`: lo POSIBLE (no lo normal). Es el más amplio de las tres tablas viejas, para no rechazar nada que ya se
 *   aceptaba. Fuera de eso el valor se rechaza con el nombre del campo, nunca se recorta.
 * - `reglas`: la clasificación clínica de adultos. La presión sigue ACC/AHA 2017 (la que ya usaban Notas y Evaluación).
 *   Orientativo: siempre decide el médico.
 */
export type ClaveSv =
  | 'ta_sistolica' | 'ta_diastolica' | 'fc' | 'fr' | 'temperatura' | 'spo2'
  | 'peso' | 'talla' | 'imc' | 'glucemia' | 'perimetro_abdominal' | 'dolor_eva';
export type EstadoSv = 'ok' | 'aviso' | 'alto' | 'bajo' | 'critico';
/** [límite superior EXCLUSIVO o null, estado, texto]; gana la primera regla que se cumpla. */
export type ReglaSv = readonly [number | null, EstadoSv, string];
export interface DefSv { nombre: string; corto: string; unidad: string; paso: number; min: number; max: number; ref: string; reglas: readonly ReglaSv[] }

export const SIGNOS_VITALES: Record<ClaveSv, DefSv> = {
  ta_sistolica: { nombre: 'Presión arterial sistólica', corto: 'PAS', unidad: 'mmHg', paso: 1, min: 40, max: 300, ref: '< 120',
    reglas: [[70, 'critico', 'Hipotensión severa'], [90, 'bajo', 'Hipotensión'], [120, 'ok', 'Normal'], [130, 'aviso', 'Elevada'],
      [140, 'alto', 'Hipertensión grado 1'], [181, 'alto', 'Hipertensión grado 2'], [null, 'critico', 'Crisis hipertensiva']] },
  ta_diastolica: { nombre: 'Presión arterial diastólica', corto: 'PAD', unidad: 'mmHg', paso: 1, min: 20, max: 200, ref: '< 80',
    reglas: [[50, 'critico', 'Muy baja'], [60, 'bajo', 'Baja'], [80, 'ok', 'Normal'], [90, 'alto', 'Hipertensión grado 1'],
      [121, 'alto', 'Hipertensión grado 2'], [null, 'critico', 'Crisis hipertensiva']] },
  fc: { nombre: 'Frecuencia cardíaca', corto: 'FC', unidad: 'lpm', paso: 1, min: 20, max: 300, ref: '60–100',
    reglas: [[40, 'critico', 'Bradicardia severa'], [60, 'bajo', 'Bradicardia'], [101, 'ok', 'Normal'], [121, 'alto', 'Taquicardia'],
      [null, 'critico', 'Taquicardia marcada']] },
  fr: { nombre: 'Frecuencia respiratoria', corto: 'FR', unidad: 'rpm', paso: 1, min: 4, max: 80, ref: '12–20',
    reglas: [[8, 'critico', 'Bradipnea severa'], [12, 'bajo', 'Bradipnea'], [21, 'ok', 'Normal'], [30, 'alto', 'Taquipnea'],
      [null, 'critico', 'Taquipnea marcada']] },
  temperatura: { nombre: 'Temperatura', corto: 'T', unidad: '°C', paso: 0.1, min: 30, max: 45, ref: '36.0–37.2',
    reglas: [[35, 'critico', 'Hipotermia'], [36, 'bajo', 'Temperatura baja'], [37.3, 'ok', 'Normal'], [38, 'aviso', 'Febrícula'],
      [39.5, 'alto', 'Fiebre'], [null, 'critico', 'Fiebre alta']] },
  spo2: { nombre: 'Saturación de oxígeno', corto: 'SpO₂', unidad: '%', paso: 1, min: 30, max: 100, ref: '≥ 95',
    reglas: [[90, 'critico', 'Hipoxemia'], [95, 'bajo', 'Saturación baja'], [null, 'ok', 'Normal']] },
  peso: { nombre: 'Peso', corto: 'Peso', unidad: 'kg', paso: 0.1, min: 0.3, max: 500, ref: '—', reglas: [] },
  talla: { nombre: 'Talla', corto: 'Talla', unidad: 'cm', paso: 0.1, min: 30, max: 250, ref: '—', reglas: [] },
  imc: { nombre: 'Índice de masa corporal', corto: 'IMC', unidad: 'kg/m²', paso: 0.1, min: 5, max: 100, ref: '18.5–24.9',
    reglas: [[18.5, 'bajo', 'Bajo peso'], [25, 'ok', 'Normal'], [30, 'aviso', 'Sobrepeso'], [35, 'alto', 'Obesidad I'],
      [40, 'alto', 'Obesidad II'], [null, 'critico', 'Obesidad III']] },
  glucemia: { nombre: 'Glucemia', corto: 'Gluc.', unidad: 'mg/dL', paso: 1, min: 10, max: 1000, ref: '70–99 (ayunas)',
    reglas: [[54, 'critico', 'Hipoglucemia severa'], [70, 'bajo', 'Hipoglucemia'], [100, 'ok', 'Normal'], [126, 'aviso', 'Elevada'],
      [250, 'alto', 'Hiperglucemia'], [null, 'critico', 'Hiperglucemia severa']] },
  perimetro_abdominal: { nombre: 'Perímetro abdominal', corto: 'P. abd.', unidad: 'cm', paso: 0.1, min: 30, max: 250, ref: '—', reglas: [] },
  dolor_eva: { nombre: 'Dolor (EVA 0–10)', corto: 'EVA', unidad: '/10', paso: 1, min: 0, max: 10, ref: '0 = sin dolor',
    reglas: [[1, 'ok', 'Sin dolor'], [4, 'aviso', 'Dolor leve'], [7, 'alto', 'Dolor moderado'], [null, 'critico', 'Dolor severo']] },
};
export const CLAVES_SV = Object.keys(SIGNOS_VITALES) as ClaveSv[];
export type SignosVitales = Partial<Record<ClaveSv, number | null>>;

const numero = (v: unknown) => {
  const n = Number(typeof v === 'string' ? v.replace(',', '.') : v);
  return v == null || v === '' || !Number.isFinite(n) ? null : n;
};

/** Estado clínico y texto de un valor; null si no hay valor o el signo no se clasifica (peso, talla…). */
export function evaluarSv(k: ClaveSv, v: unknown): { estado: EstadoSv; texto: string } | null {
  const n = numero(v);
  if (n == null) return null;
  for (const [lim, estado, texto] of SIGNOS_VITALES[k].reglas) if (lim === null || n < lim) return { estado, texto };
  return null;
}

/** Banda normal [desde, hasta) para pintarla en las gráficas de tendencia; null si el signo no tiene. */
export function bandaNormalSv(k: ClaveSv): [number, number] | null {
  const d = SIGNOS_VITALES[k], i = d.reglas.findIndex(([, e]) => e === 'ok'), ok = d.reglas[i];
  if (!ok) return null;
  return [d.reglas[i - 1]?.[0] ?? d.min, ok[0] ?? d.max];
}

/** Por debajo, dentro o por encima de lo normal ('' si no hay valor o el signo no tiene banda). */
export function sentidoSv(k: ClaveSv, v: unknown): '' | 'bajo' | 'ok' | 'alto' {
  const n = numero(v), r = SIGNOS_VITALES[k].reglas, ok = r.findIndex(([, e]) => e === 'ok');
  if (n == null || ok < 0) return '';
  const i = r.findIndex(([lim]) => lim === null || n < lim);
  return i < ok ? 'bajo' : i > ok ? 'alto' : 'ok';
}

/** Mensaje si el valor está fuera de lo posible (vacío es «sin dato», no error). */
export function fueraDeLoPosibleSv(k: ClaveSv, v: unknown): string | null {
  const n = numero(v), d = SIGNOS_VITALES[k];
  if (n == null || (n >= d.min && n <= d.max)) return null;
  return `${d.nombre}: ${n} está fuera de lo posible (${d.min} a ${d.max} ${d.unidad}).`;
}

const GRAVEDAD: EstadoSv[] = ['critico', 'alto', 'aviso', 'bajo', 'ok'];
/** La peor de las dos de la presión, para el chip «PA 150/95». */
export function peorTaSv(sis: unknown, dia: unknown) {
  const a = evaluarSv('ta_sistolica', sis), b = evaluarSv('ta_diastolica', dia);
  return GRAVEDAD.map((e) => [a, b].find((x) => x?.estado === e)).find(Boolean) ?? null;
}

/** IMC con un decimal (peso en kg, talla en cm); null si falta un dato. */
export function imcSv(pesoKg: unknown, tallaCm: unknown): number | null {
  const p = numero(pesoKg), t = numero(tallaCm);
  if (!p || !t) return null;
  return Math.round((p / (t / 100) ** 2) * 10) / 10;
}
/** Libras → kg con un decimal (Certificados y Evaluación aceptan lbs; la base guarda kg). */
export const kgDeLbs = (lbs: unknown) => { const n = numero(lbs); return n == null ? null : Math.round((n / 2.20462) * 10) / 10; };

/**
 * Cómo se llama cada signo en las cuatro tablas de hoy, para leerlas igual hasta que fcu-5 las junte:
 * `clinico.hc_signos_vitales`, `clinico.evaluaciones`, `clinico.notas_evolucion` y `documentos.certificados`.
 */
export type FuenteSv = 'historia' | 'evaluacion' | 'nota' | 'certificado';
export const COLUMNAS_SV: Record<FuenteSv, Partial<Record<ClaveSv, string>>> = {
  historia: { ta_sistolica: 'presion_sistolica', ta_diastolica: 'presion_diastolica', fc: 'frecuencia_cardiaca', fr: 'frecuencia_resp',
    temperatura: 'temperatura', spo2: 'saturacion_o2', peso: 'peso', talla: 'talla', imc: 'imc', glucemia: 'glucosa', perimetro_abdominal: 'perimetro_abdominal' },
  evaluacion: { ta_sistolica: 'sv_presion_sistolica', ta_diastolica: 'sv_presion_diastolica', fc: 'sv_fc', fr: 'sv_fr', temperatura: 'sv_temperatura',
    spo2: 'sv_spo2', peso: 'sv_peso', talla: 'sv_talla', imc: 'sv_imc' },
  nota: { ta_sistolica: 'ta_sistolica', ta_diastolica: 'ta_diastolica', fc: 'fc', fr: 'fr', temperatura: 'temperatura', spo2: 'spo2', peso: 'peso',
    glucemia: 'glucemia', dolor_eva: 'dolor_eva' },
  certificado: { ta_sistolica: 'sv_ta_sistolica', ta_diastolica: 'sv_ta_diastolica', fc: 'sv_fc', fr: 'sv_resp', peso: 'sv_peso', talla: 'sv_talla' },
};

/** Una fila de cualquiera de las cuatro tablas → signos con las claves únicas (el IMC se calcula si falta). */
export function svDe(fuente: FuenteSv, fila: Record<string, unknown>): SignosVitales {
  const out: SignosVitales = {};
  for (const [k, col] of Object.entries(COLUMNAS_SV[fuente]) as [ClaveSv, string][]) {
    const n = numero(fila[col]);
    if (n != null) out[k] = n;
  }
  if (fuente === 'certificado' && fila.sv_peso_unidad === 'lbs' && out.peso != null) out.peso = kgDeLbs(out.peso);
  if (out.imc == null) { const i = imcSv(out.peso, out.talla); if (i != null) out.imc = i; }
  return out;
}

/** Un signo listo para mostrarse: la presión va junta («120/80»). `n` es la cifra para comparar con la consulta anterior. */
export interface LecturaSv { clave: ClaveSv | 'ta'; etiqueta: string; valor: string; unidad: string; estado: EstadoSv | null; texto: string; n: number | null; decimales: number }
const ORDEN_LECTURA: ClaveSv[] = ['fc', 'fr', 'temperatura', 'spo2', 'peso', 'talla', 'imc', 'glucemia', 'perimetro_abdominal', 'dolor_eva'];
const cifraEs = (n: number, dec: number) => n.toLocaleString('es-DO', { maximumFractionDigits: dec });

/** Lo que muestran la pieza del kit, la lectura de la nota, la consulta y el expediente: un solo orden y un solo texto. */
export function leerSv(s: SignosVitales): LecturaSv[] {
  const out: LecturaSv[] = [], sis = s.ta_sistolica ?? null, dia = s.ta_diastolica ?? null;
  if (sis != null || dia != null) {
    const r = peorTaSv(sis, dia);
    out.push({ clave: 'ta', etiqueta: 'Presión arterial', valor: `${sis ?? '?'}/${dia ?? '?'}`, unidad: 'mmHg', estado: r?.estado ?? null, texto: r?.texto ?? '', n: sis, decimales: 0 });
  }
  for (const k of ORDEN_LECTURA) {
    const v = s[k];
    if (v == null) continue;
    const d = SIGNOS_VITALES[k], dec = d.paso < 1 ? 1 : 0, r = evaluarSv(k, v);
    out.push({ clave: k, etiqueta: d.nombre, valor: cifraEs(v, dec), unidad: d.unidad, estado: r?.estado ?? null, texto: r?.texto ?? '', n: v, decimales: dec });
  }
  return out;
}
