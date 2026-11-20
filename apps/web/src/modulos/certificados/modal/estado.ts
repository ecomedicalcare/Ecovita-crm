import type { CertDetalle, IdiomaCert, MedicoCert, OpcionesCert, PacienteCert, TipoCert } from '@ecovita/shared';
import { cuerpoParaTipo, desarmar, letraSexo } from './texto';

/** Estado del modal de emisión (_swalCert / _poblarEdicion / preConfirm de certificados-funciones.js). */
export interface FormCert {
  tipo: TipoCert; idioma: IdiomaCert; med: MedicoCert | null; pac: PacienteCert | null; cuerpo: string; tablaPac: boolean;
  empresa: number; cofirma: boolean; cofirmante: number; autoCorreo: boolean; autoWa: boolean;
  incap: boolean; dx: string; fi: string; ff: string; diasRep: string; aptoViaje: boolean;
  svIncluir: boolean; ta_s: string; ta_d: string; fc: string; resp: string;
  antroIncluir: boolean; peso: string; unidad: 'kg' | 'lbs'; talla: string;
  vig: string; vigCustom: string; obs: string;
  destino: string; apostillar: boolean;
}
const VIGS = [30, 60, 90, 180];
const s = (v: unknown) => (v == null ? '' : String(v));

export function nuevo(op: OpcionesCert): FormCert {
  const def = op.vigDefecto > 0 ? op.vigDefecto : 90, std = VIGS.includes(def);
  return {
    tipo: 'escolar', idioma: 'es', med: op.medicoPropio, pac: null, cuerpo: '', tablaPac: false, empresa: 0, cofirma: false, cofirmante: 0, autoCorreo: false, autoWa: false,
    incap: false, dx: '', fi: '', ff: '', diasRep: '', aptoViaje: true, svIncluir: false, ta_s: '', ta_d: '', fc: '', resp: '',
    antroIncluir: false, peso: '', unidad: 'lbs', talla: '', vig: std ? String(def) : 'custom', vigCustom: std ? '' : String(def), obs: '',
    destino: '', apostillar: false,
  };
}

/** _poblarEdicion: signos (marcados si hay datos), peso en la unidad guardada, vigencia, tipo y texto sin marcadores. */
export function desdeDetalle(op: OpcionesCert, d: CertDetalle, renovar: boolean): FormCert {
  const f = nuevo(op), sv = d.sv, dias = d.dias_vigencia || 90, { cuerpo, tablaPac } = desarmar(d.texto_personalizado ?? '');
  const antro = !!(sv.peso || sv.talla);
  return {
    ...f, tipo: d.tipo, idioma: d.idioma, med: renovar ? f.med : d.medico, pac: d.paciente,
    cuerpo: d.texto_personalizado ? cuerpo : '', tablaPac: d.texto_personalizado ? tablaPac : f.tablaPac,
    svIncluir: !!(sv.ta_s || sv.fc || sv.resp), ta_s: s(sv.ta_s), ta_d: s(sv.ta_d), fc: s(sv.fc), resp: s(sv.resp),
    antroIncluir: antro, unidad: sv.peso_unidad, talla: s(sv.talla), peso: sv.peso ? (sv.peso_unidad === 'lbs' ? (sv.peso * 2.20462).toFixed(1) : s(sv.peso)) : '',
    vig: VIGS.includes(+dias) ? String(dias) : 'custom', vigCustom: VIGS.includes(+dias) ? '' : String(dias), obs: d.observaciones ?? '',
    incap: d.tipo === 'laboral' && !!(d.diagnostico || d.fecha_inicio), dx: d.diagnostico ?? '', fi: d.fecha_inicio?.slice(0, 10) ?? '', ff: d.fecha_fin?.slice(0, 10) ?? '',
    diasRep: s(d.reposo_dias), aptoViaje: d.apto, destino: d.destino ?? '', apostillar: d.apostilla.pedir,
  };
}

export const diasVigencia = (f: FormCert) => (f.vig === 'custom' ? parseInt(f.vigCustom, 10) || 90 : parseInt(f.vig, 10) || 90);
/** ¿El cuerpo sigue siendo la plantilla genérica (M o F) del tipo e idioma? Entonces se puede reemplazar sin preguntar. */
export function esGenerico(f: FormCert, bd: OpcionesCert['plantillas'], idioma = f.idioma) {
  const t = f.cuerpo.trim();
  return !t || t === cuerpoParaTipo(f.tipo, 'o', idioma, f.incap, bd, f.pac) || t === cuerpoParaTipo(f.tipo, 'a', idioma, f.incap, bd, f.pac);
}
export const plantillaDe = (f: FormCert, bd: OpcionesCert['plantillas']) => cuerpoParaTipo(f.tipo, letraSexo(f.pac), f.idioma, f.incap, bd, f.pac);

/** Laboral: fecha fin = inicio + días − 1. */
export function fechaFin(ini: string, dias: string) {
  const n = parseInt(dias, 10);
  if (!(n > 0) || !ini) return '';
  const d = new Date(`${ini}T12:00:00`); d.setDate(d.getDate() + n - 1);
  return d.toISOString().slice(0, 10);
}

/** Lo que se envía a crear/editar (los mismos campos del FormData del CRM). */
export function cuerpoPeticion(f: FormCert, texto: string) {
  const p: Record<string, unknown> = {
    tipo_certificado: f.tipo, idioma_certificado: f.idioma, medico_ref_id: f.med?.id ?? '', observaciones: f.obs.trim(), texto_personalizado: texto,
    mostrar_datos_pac: f.tablaPac ? '1' : '0', dias_vigencia: diasVigencia(f), sv_incluir_en_pdf: f.svIncluir ? '1' : '0',
    destino_pais: f.destino.trim(), apostillar: f.apostillar ? '1' : '0',
    sv_ta_sistolica: f.ta_s, sv_ta_diastolica: f.ta_d, sv_fc: f.fc, sv_resp: f.resp,
  };
  if (f.antroIncluir) {
    const raw = parseFloat(f.peso) || 0;
    p.sv_peso = (f.unidad === 'lbs' && raw > 0 ? +(raw * 0.453592).toFixed(2) : raw) || ''; p.sv_peso_unidad = f.unidad; p.sv_talla = f.talla;
  } else { p.sv_peso = ''; p.sv_peso_unidad = 'lbs'; p.sv_talla = ''; }
  if (f.tipo === 'laboral') Object.assign(p, { diagnostico: f.dx, fecha_inicio: f.fi, fecha_fin: f.ff, reposo_dias: f.incap ? f.diasRep : '', apto: '1' });
  else if (f.tipo === 'viaje') p.apto = f.aptoViaje ? '1' : '0';
  else if (f.tipo === 'academico') Object.assign(p, { diagnostico: f.dx, fecha_inicio: f.fi, fecha_fin: f.ff, apto: '1' });
  else p.apto = '1';
  return p;
}
