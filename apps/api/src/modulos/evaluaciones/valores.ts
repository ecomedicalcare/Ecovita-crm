import { APTITUD_EVAL, CAMPOS_EVAL, LARGO_EVAL, MOTIVOS_EVAL, NEGABLES_EVAL, VACUNAS_EVAL, type GuardarEval, type MotivoEval, type ValoresEval } from '@ecovita/shared';
import { s } from './comun';

/**
 * Lo que se guarda de una evaluación (evValoresDesdePost y evMotivoLeer del CRM). Mismas reglas: peso siempre en kg,
 * 0 → NULL en signos, «Negado»/«Pendiente» como listas, motivo en JSON que además deja las casillas de siempre,
 * y sin datos laborales escondidos cuando el motivo no es laboral. Corrige del CRM: el IMC se recalcula aquí.
 */
type Fila = Record<string, unknown>;
const OPCIONES = new Map(MOTIVOS_EVAL.flatMap(([c, , , ops]) => ops.map(([k]) => [k, c] as const)));
const CATS = MOTIVOS_EVAL.map(([c]) => c);
const LAB = ['lab_empresa_nombre', 'lab_puesto', 'lab_departamento', 'lab_contacto', 'lab_contacto_cargo', 'lab_correo', 'lab_telefono', 'aut_destinatario', 'aut_correo'];
const sinEtiquetas = (t: string) => t.replace(/<[^>]*>/g, '');

/** Motivo de una evaluación; las de antes (sin motivo_detalle) se leen de sus casillas. */
export function motivoLeer(d: Fila): MotivoEval {
  let j: unknown = null;
  try { j = d.motivo_detalle ? JSON.parse(s(d.motivo_detalle)) : null; } catch { j = null; }
  const otro = s(d.motivo_otro).trim();
  if (j && typeof j === 'object' && Array.isArray((j as MotivoEval).cat)) {
    const m = j as MotivoEval, txt: Record<string, string> = {};
    for (const [k, v] of Object.entries(m.txt ?? {})) if (typeof v === 'string') txt[k] = v;
    const cat = m.cat.filter((x) => typeof x === 'string');
    if (otro) { txt.otro = otro; if (!cat.includes('otro')) cat.push('otro'); }
    return { cat, op: (m.op ?? []).filter((x) => typeof x === 'string'), txt };
  }
  const cat: string[] = [], op: string[] = [];
  const mapa: [string, string, string | null][] = [['motivo_preempleo', 'laboral', 'lab_preempleo'], ['motivo_control_periodico', 'laboral', 'lab_periodica'],
    ['motivo_estudios', 'estudios', null], ['motivo_migracion', 'migracion', null], ['motivo_viaje_turistico', 'viaje', 'via_turismo'],
    ['motivo_viaje_laboral', 'viaje', 'via_laboral'], ['motivo_chequeo_rutinario', 'salud', 'sal_chequeo']];
  for (const [col, c, o] of mapa) {
    if (!(d[col] === true || Number(d[col]) === 1)) continue;
    if (!cat.includes(c)) cat.push(c);
    if (o) op.push(o);
  }
  if (otro) cat.push('otro');
  return { cat, op, txt: otro ? { otro } : {} };
}

/** Columna → valor listo para la base. */
export function valoresGuardar(g: GuardarEval, aptSiempre: boolean): Record<string, unknown> {
  const p = (g.valores ?? {}) as ValoresEval, v: Record<string, unknown> = {};
  const str = (k: string) => s(p[k]).trim();
  for (const c of CAMPOS_EVAL.texto) v[c] = sinEtiquetas(str(c)).slice(0, LARGO_EVAL[c] ?? 500);
  for (const c of CAMPOS_EVAL.bool) v[c] = p[c] === true || p[c] === 1 || p[c] === '1';
  for (const c of CAMPOS_EVAL.entero) { const x = Math.trunc(Number(p[c]) || 0); v[c] = x > 0 ? x : null; }
  if (v.sv_spo2 != null) v.sv_spo2 = Math.min(100, Number(v.sv_spo2));
  for (const c of CAMPOS_EVAL.real) { const x = Number(String(p[c] ?? '').replace(',', '.')); v[c] = Number.isFinite(x) && x > 0 ? x : null; }
  for (const c of CAMPOS_EVAL.fecha) v[c] = /^\d{4}-\d{2}-\d{2}$/.test(str(c)) ? str(c) : null;
  for (const c of CAMPOS_EVAL.conteo) v[c] = Math.max(0, Math.trunc(Number(p[c]) || 0));

  // Peso: se guarda siempre en kg; el IMC se recalcula con el peso y la talla guardados
  v.sv_peso_unidad = g.peso_unidad === 'lbs' ? 'lbs' : 'kg';
  if (v.sv_peso != null && v.sv_peso_unidad === 'lbs') v.sv_peso = Math.round(Number(v.sv_peso) * 0.453592 * 100) / 100;
  if (v.sv_peso != null && v.sv_talla != null) v.sv_imc = Math.round((Number(v.sv_peso) / (Number(v.sv_talla) / 100) ** 2) * 10) / 10;
  v.epi_actividad_fisica = ['adecuada', 'insuficiente', 'sedentarismo'].includes(g.actividad_fisica) ? g.actividad_fisica : null;

  // «Niega» solo si no está marcado «Sí»; vacunas en tres estados
  for (const [col, campos] of Object.entries(NEGABLES_EVAL)) {
    const pedidos = new Set(s(p[col]).split(','));
    v[col] = campos.filter((c) => pedidos.has(c) && !v[c]).join(',');
  }
  const neg = new Set(s(p.vac_negados).split(',')), pen = new Set(s(p.vac_pendientes).split(','));
  const vacs = VACUNAS_EVAL.map(([c]) => c);
  v.vac_negados = vacs.filter((c) => !v[c] && neg.has(c)).join(',');
  v.vac_pendientes = vacs.filter((c) => !v[c] && !neg.has(c) && pen.has(c)).join(',');

  // Firma del paciente: solo una imagen PNG/JPEG dibujada en el pad (hasta ~400 KB)
  const firma = s(p.firma_paciente_img);
  v.firma_paciente_img = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(firma) && firma.length < 560_000 ? firma : '';
  v.aptitud = APTITUD_EVAL.some(([k]) => k === g.aptitud) ? g.aptitud : null;
  if (v.aut_no_autoriza) { v.aut_estudios = false; v.aut_aptitud = false; }

  // Motivo por categorías + las casillas de siempre (listado, reportes y PDF viejos)
  const m = g.motivo ?? { cat: [], op: [], txt: {} };
  let cats = CATS.filter((c) => (m.cat ?? []).includes(c));
  const ops = (m.op ?? []).filter((k) => typeof k === 'string' && cats.includes(OPCIONES.get(k) ?? ''));
  const txt: Record<string, string> = {};
  for (const [c, x] of Object.entries(m.txt ?? {})) { const t = sinEtiquetas(s(x)).trim().slice(0, 300); if (t && cats.includes(c) && c !== 'otro') txt[c] = t; }
  v.motivo_otro = cats.includes('otro') ? sinEtiquetas(s(m.txt?.otro)).trim().slice(0, 120) : '';
  if (!v.motivo_otro) cats = cats.filter((c) => c !== 'otro');
  v.motivo_detalle = JSON.stringify({ v: 1, cat: cats, op: ops, txt });
  const tiene = (c: string) => cats.includes(c), op = (k: string) => ops.includes(k);
  const labOps = ops.filter((k) => k.startsWith('lab_'));
  v.motivo_preempleo = tiene('laboral') && (!labOps.length || labOps.some((k) => k !== 'lab_periodica'));
  v.motivo_control_periodico = op('lab_periodica');
  v.motivo_estudios = tiene('estudios');
  v.motivo_migracion = tiene('migracion');
  v.motivo_viaje_laboral = op('via_laboral');
  v.motivo_viaje_turistico = op('via_turismo') || op('via_visa') || op('via_familiar') || (tiene('viaje') && !op('via_laboral'));
  v.motivo_chequeo_rutinario = tiene('salud');
  if (!tiene('laboral')) {
    for (const c of LAB) v[c] = '';
    v.aut_estudios = v.aut_aptitud = v.aut_no_autoriza = false;
    if (!aptSiempre) { v.aptitud = null; v.aptitud_restricciones = ''; }
  }
  return v;
}

/** Valores de una evaluación guardada para el formulario (columnas conocidas). */
export function valoresLeer(d: Fila): ValoresEval {
  const out: ValoresEval = {};
  const todas = [...CAMPOS_EVAL.bool, ...CAMPOS_EVAL.texto, ...CAMPOS_EVAL.entero, ...CAMPOS_EVAL.real, ...CAMPOS_EVAL.fecha, ...CAMPOS_EVAL.conteo,
    'ant_negados', 'antfam_negados', 'epi_negados', 'vac_negados', 'vac_pendientes', 'aptitud', 'epi_actividad_fisica', 'firma_paciente_img'];
  for (const c of todas) {
    const x = d[c];
    out[c] = x == null ? (CAMPOS_EVAL.bool.includes(c as never) ? false : null) : typeof x === 'boolean' || typeof x === 'number' ? x : x instanceof Date ? x.toISOString().slice(0, 10) : String(x);
  }
  for (const c of [...CAMPOS_EVAL.real, ...CAMPOS_EVAL.entero, ...CAMPOS_EVAL.conteo]) if (out[c] != null) out[c] = Number(out[c]);
  return out;
}
