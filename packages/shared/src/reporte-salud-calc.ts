import type { ClasifEval } from './evaluaciones.js';
import {
  CATS_IMC, CATS_PRESION, ENFERMEDADES_RS, RANGOS_EDAD, capituloCie10, categoriaImcRs, categoriaPresion, clasificarRs,
  estudiosPendientes, indiceSalud, parsearMedicamentos, rangoEdad, type EvalRs,
} from './reporte-salud.js';

/** Agregación del reporte (so_obtenerDatosReporte, so_obtenerPrioritarios, so_generarRecomendaciones del CRM). Pura: sin base. */
type Hab = 'tabaco' | 'alcohol' | 'drogas';
export interface FilaRs {
  id: number; codigo: string; nombre: string; apellido: string; edad: number | null; sexo: string; empresa: string | null; estado: string; fecha: string;
  clasificacion: ClasifEval; diagnostico: string; habitos: { tipo: Hab; detalle: string }[]; pendientes: string[]; aptitud: string | null;
}
export interface PrioritarioRs { id: number; nombre: string; edad: number | null; sexo: string; empresa: string | null; nivel: 'urgente' | 'seguimiento'; motivos: string[]; accion: string }
export interface DatosRs {
  total: number; kpi: Record<ClasifEval, number> & { pendientes: number }; indice: { valor: number; nivel: string; color: string } | null;
  cobertura: number | null; enfermedades: { nombre: string; cantidad: number; pct: number }[];
  cie10: { codigo: string; nombre: string; capitulo: string; cantidad: number; pct: number }[]; capitulos: { capitulo: string; cantidad: number }[];
  sexo: { M: number; F: number; otro: number }; edad: Record<string, number>; imc: Record<string, number>; presion: Record<string, number>;
  habitos: Record<Hab, { si: number; no: number }>; actividad: { adecuada: number; insuficiente: number; sedentarismo: number; sin_dato: number };
  medicamentos: { nombre: string; cantidad: number }[]; prioritarios: PrioritarioRs[]; urgentes: number; recomendaciones: string[];
}

const pct = (n: number, t: number) => (t ? Math.round((n / t) * 1000) / 10 : 0);
const HAB_TXT: Record<Hab, string> = { tabaco: 'Reporta tabaquismo activo', alcohol: 'Reporta consumo de alcohol', drogas: 'Reporta consumo de sustancias' };

/** Motivos y acción recomendada de un paciente prioritario (so_motivoPrioridad). */
function prioridad(e: EvalRs): { motivos: string[]; accion: string } {
  const m: string[] = [];
  const pa = (e.pas ?? 0) >= 160 || (e.pad ?? 0) >= 100, imc = e.imc ?? 0;
  if (pa) m.push(`Presión arterial crítica (${e.pas ?? 0}/${e.pad ?? 0} mmHg)`);
  if (imc >= 35) m.push(`IMC en rango de obesidad severa (${imc.toFixed(1)})`);
  for (const [k, n] of ENFERMEDADES_RS) if (e.ant[k]) m.push(n);
  for (const h of ['tabaco', 'alcohol', 'drogas'] as Hab[]) if (e.habitos[h].si) m.push(HAB_TXT[h]);
  if (!m.length) m.push('Antecedente sin tratamiento activo declarado');
  const accion = pa || e.ant.ant_cardiaca ? 'Referir a cardiología con carácter prioritario'
    : e.ant.ant_diabetes ? 'Referir a endocrinología / iniciar control glicémico' : e.ant.ant_renal ? 'Referir a nefrología'
    : e.ant.ant_respiratoria ? 'Referir a neumología' : e.ant.ant_hepatica ? 'Referir a gastroenterología / hepatología'
    : imc >= 35 ? 'Referir a nutrición / evaluación de obesidad' : e.habitos.drogas.si ? 'Referir a psicología / bienestar ocupacional'
    : e.habitos.tabaco.si || e.habitos.alcohol.si ? 'Orientación y seguimiento por hábito tóxico activo' : 'Iniciar tratamiento y programar reevaluación';
  return { motivos: m, accion };
}

/** Recomendaciones automáticas (umbrales del CRM: 15 % enfermedad, 10 % tabaco y alcohol, 5 % sustancias, 20 % sedentarismo). */
function recomendaciones(d: Pick<DatosRs, 'enfermedades' | 'habitos' | 'actividad'>, total: number): string[] {
  if (!total) return [];
  const r: string[] = [];
  for (const e of d.enfermedades) if (e.pct >= 15) r.push(`Se identificó una prevalencia importante de ${e.nombre} (${e.pct}% de los evaluados). Se recomienda evaluación especializada y seguimiento periódico para este grupo.`);
  const t = pct(d.habitos.tabaco.si, total), a = pct(d.habitos.alcohol.si, total), s = pct(d.habitos.drogas.si, total), sed = pct(d.actividad.sedentarismo, total);
  if (t >= 10) r.push(`El ${t}% de los evaluados reporta tabaquismo activo. Se recomienda implementar un programa de cesación tabáquica en la empresa.`);
  if (a >= 10) r.push(`El ${a}% reporta consumo de alcohol. Se sugiere orientación sobre consumo responsable.`);
  if (s >= 5) r.push(`El ${s}% reporta consumo de sustancias. Se recomienda evaluación por el departamento de bienestar/psicología ocupacional.`);
  if (sed >= 20) r.push(`El ${sed}% de la población evaluada presenta sedentarismo. Se recomienda promover un programa de actividad física laboral.`);
  if (!r.length) r.push('No se identificaron hallazgos de prevalencia relevante en este filtro. La población evaluada se mantiene mayormente dentro de parámetros saludables.');
  return r.slice(0, 6);
}

/** Todo el reporte a partir de las evaluaciones ya filtradas. `plantilla` = empleados de la empresa filtrada (cobertura). */
export function calcularReporte(evs: EvalRs[], plantilla: number | null): { datos: DatosRs; filas: FilaRs[] } {
  const total = evs.length;
  const kpi = { sano: 0, tratado: 0, referido: 0, enfermo_sin_tratamiento: 0, pendientes: 0 };
  const enf = new Map<string, number>(), cie = new Map<string, { nombre: string; n: number }>(), med = new Map<string, number>();
  const sexo = { M: 0, F: 0, otro: 0 };
  const edad = Object.fromEntries(RANGOS_EDAD.map((r) => [r, 0])), imc = Object.fromEntries(CATS_IMC.map((r) => [r, 0])), presion = Object.fromEntries(CATS_PRESION.map((r) => [r, 0]));
  const habitos = { tabaco: { si: 0, no: 0 }, alcohol: { si: 0, no: 0 }, drogas: { si: 0, no: 0 } };
  const actividad = { adecuada: 0, insuficiente: 0, sedentarismo: 0, sin_dato: 0 };
  const filas: FilaRs[] = [], prioritarios: PrioritarioRs[] = [];
  for (const e of evs) {
    const c = clasificarRs(e);
    kpi[c]++;
    const diag = ENFERMEDADES_RS.filter(([k]) => e.ant[k]).map(([, n]) => n);
    for (const n of diag) enf.set(n, (enf.get(n) ?? 0) + 1);
    for (const d of e.diagnosticos) if (d.codigo || d.nombre) { const k = d.codigo || d.nombre; cie.set(k, { nombre: d.nombre, n: (cie.get(k)?.n ?? 0) + 1 }); }
    if (e.sexo === 'M') sexo.M++; else if (e.sexo === 'F') sexo.F++; else sexo.otro++;
    edad[rangoEdad(e.edad)]!++;
    const ci = categoriaImcRs(e.imc); if (ci) imc[ci]!++;
    const cp = categoriaPresion(e.pas, e.pad); if (cp) presion[cp]!++;
    for (const h of ['tabaco', 'alcohol', 'drogas'] as Hab[]) habitos[h][e.habitos[h].si ? 'si' : 'no']++;
    if (e.actividad === 'adecuada' || e.actividad === 'insuficiente' || e.actividad === 'sedentarismo') actividad[e.actividad]++; else actividad.sin_dato++;
    for (const m of parsearMedicamentos(e.medicamentos)) med.set(m, (med.get(m) ?? 0) + 1);
    const pendientes = estudiosPendientes(e);
    if (pendientes.length) kpi.pendientes++;
    const hab = (['tabaco', 'alcohol', 'drogas'] as Hab[]).filter((h) => e.habitos[h].si).map((h) => ({ tipo: h, detalle: e.habitos[h].detalle }));
    filas.push({ id: e.id, codigo: e.codigo, nombre: e.nombre, apellido: e.apellido, edad: e.edad, sexo: e.sexo, empresa: e.empresa, estado: e.estado, fecha: e.fecha,
      clasificacion: c, diagnostico: [...diag, ...e.diagnosticos.map((d) => `${d.codigo ? `${d.codigo} ` : ''}${d.nombre}`)].join(', ') || '—', habitos: hab, pendientes, aptitud: e.aptitud });
    if (c === 'referido' || c === 'enfermo_sin_tratamiento' || hab.length) {
      const pr = prioridad(e);
      prioritarios.push({ id: e.id, nombre: `${e.nombre} ${e.apellido}`.trim(), edad: e.edad, sexo: e.sexo, empresa: e.empresa, nivel: c === 'referido' ? 'urgente' : 'seguimiento', ...pr });
    }
  }
  prioritarios.sort((a, b) => (a.nivel === b.nivel ? 0 : a.nivel === 'urgente' ? -1 : 1));
  const enfermedades = [...enf].map(([nombre, cantidad]) => ({ nombre, cantidad, pct: pct(cantidad, total) })).sort((a, b) => b.cantidad - a.cantidad);
  const cie10 = [...cie].map(([codigo, v]) => ({ codigo: /^[A-Z]\d/i.test(codigo) ? codigo.toUpperCase() : '', nombre: v.nombre, capitulo: capituloCie10(codigo), cantidad: v.n, pct: pct(v.n, total) }))
    .sort((a, b) => b.cantidad - a.cantidad);
  const caps = new Map<string, number>();
  for (const x of cie10) caps.set(x.capitulo, (caps.get(x.capitulo) ?? 0) + x.cantidad);
  const datos: DatosRs = {
    total, kpi, indice: indiceSalud(kpi, total), cobertura: plantilla && plantilla > 0 ? Math.round((total / plantilla) * 1000) / 10 : null,
    enfermedades, cie10: cie10.slice(0, 10), capitulos: [...caps].map(([capitulo, cantidad]) => ({ capitulo, cantidad })).sort((a, b) => b.cantidad - a.cantidad),
    sexo, edad, imc, presion, habitos, actividad, medicamentos: [...med].map(([nombre, cantidad]) => ({ nombre, cantidad })).sort((a, b) => b.cantidad - a.cantidad).slice(0, 8),
    prioritarios, urgentes: prioritarios.filter((p) => p.nivel === 'urgente').length, recomendaciones: [],
  };
  datos.recomendaciones = recomendaciones(datos, total);
  return { datos, filas };
}
