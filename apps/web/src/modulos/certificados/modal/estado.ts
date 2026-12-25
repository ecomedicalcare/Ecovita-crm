import { afirmaApto, porLlenarCert, rangoCert } from '@ecovita/shared';
import type { CertDetalle, IdiomaCert, MedicoCert, OpcionesCert, PacienteCert, TipoCert } from '@ecovita/shared';
import { cuerpoParaTipo, desarmar, letraSexo } from './texto';
import { llenar, ubicar } from './reposo';
import type { Redaccion } from '../deConsulta/texto';

/** Estado del modal de emisión (_swalCert / _poblarEdicion / preConfirm de certificados-funciones.js). */
export interface FormCert {
  tipo: TipoCert; idioma: IdiomaCert; med: MedicoCert | null; pac: PacienteCert | null; cuerpo: string; tablaPac: boolean;
  /** En qué parte del cuerpo está cada dato del reposo (`reposo.ts`). */
  tramos: Redaccion['tramos'];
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
    tipo: 'escolar', idioma: 'es', med: op.medicoPropio, pac: null, cuerpo: '', tramos: [], tablaPac: false, empresa: 0, cofirma: false, cofirmante: 0, autoCorreo: false, autoWa: false,
    incap: false, dx: '', fi: '', ff: '', diasRep: '', aptoViaje: true, svIncluir: false, ta_s: '', ta_d: '', fc: '', resp: '',
    antroIncluir: false, peso: '', unidad: 'lbs', talla: '', vig: std ? String(def) : 'custom', vigCustom: std ? '' : String(def), obs: '',
    destino: '', apostillar: false,
  };
}

/** _poblarEdicion: signos (marcados si hay datos), peso en la unidad guardada, vigencia, tipo y texto sin marcadores. */
export function desdeDetalle(op: OpcionesCert, d: CertDetalle, renovar: boolean): FormCert {
  const f = nuevo(op), sv = d.sv, dias = d.dias_vigencia || 90, { cuerpo, tablaPac } = desarmar(d.texto_personalizado ?? '');
  const antro = !!(sv.peso || sv.talla);
  return ubicar({
    ...f, tipo: d.tipo, idioma: d.idioma, med: renovar ? f.med : d.medico, pac: d.paciente,
    cuerpo: d.texto_personalizado ? cuerpo : '', tablaPac: d.texto_personalizado ? tablaPac : f.tablaPac,
    svIncluir: !!(sv.ta_s || sv.fc || sv.resp), ta_s: s(sv.ta_s), ta_d: s(sv.ta_d), fc: s(sv.fc), resp: s(sv.resp),
    antroIncluir: antro, unidad: sv.peso_unidad, talla: s(sv.talla), peso: sv.peso ? (sv.peso_unidad === 'lbs' ? (sv.peso * 2.20462).toFixed(1) : s(sv.peso)) : '',
    vig: VIGS.includes(+dias) ? String(dias) : 'custom', vigCustom: VIGS.includes(+dias) ? '' : String(dias), obs: d.observaciones ?? '',
    incap: d.tipo === 'laboral' && !!(d.diagnostico || d.fecha_inicio), dx: d.diagnostico ?? '', fi: d.fecha_inicio?.slice(0, 10) ?? '', ff: d.fecha_fin?.slice(0, 10) ?? '',
    diasRep: s(d.reposo_dias), aptoViaje: d.apto, destino: d.destino ?? '', apostillar: d.apostilla.pedir,
  });
}

export const diasVigencia = (f: FormCert) => (f.vig === 'custom' ? parseInt(f.vigCustom, 10) || 90 : parseInt(f.vig, 10) || 90);
/** ¿El cuerpo sigue siendo la plantilla genérica (M o F) del tipo e idioma? Entonces se puede reemplazar sin preguntar. */
export function esGenerico(f: FormCert, bd: OpcionesCert['plantillas'], idioma = f.idioma) {
  const t = f.cuerpo.trim();
  // Con los datos del reposo ya puestos sigue siendo la plantilla: nadie escribió nada a mano
  return !t || (['o', 'a'] as const).some((x) => t === llenar({ ...f, idioma, tramos: [], cuerpo: cuerpoParaTipo(f.tipo, x, idioma, f.incap, bd, f.pac) }).cuerpo.trim());
}
export const plantillaDe = (f: FormCert, bd: OpcionesCert['plantillas']) => cuerpoParaTipo(f.tipo, letraSexo(f.pac), f.idioma, f.incap, bd, f.pac);
/** El formulario con la plantilla de su tipo e idioma en el cuerpo, y los datos del reposo ya puestos. */
export const conPlantilla = (f: FormCert, bd: OpcionesCert['plantillas']) => llenar({ ...f, tramos: [], cuerpo: plantillaDe(f, bd) });

/** Los límites salen de la tabla única de signos (los mismos de la API). */
export const SIGNO = { ta_s: 'ta_sistolica', ta_d: 'ta_diastolica', fc: 'fc', resp: 'fr', peso: 'peso', talla: 'talla' } as const;
export type ErroresCert = Partial<Record<keyof typeof SIGNO | 'pac' | 'med' | 'cofirmante' | 'vigCustom' | 'cuerpo' | 'diasRep', string>>;
/** «Otra» vigencia vacía o fuera de rango (antes salía con 90 días sin decirlo). */
export const vigenciaMala = (f: FormCert) => { const n = Number(f.vigCustom); return f.vig === 'custom' && !(f.vigCustom.trim() && n >= 1 && n <= 3650); };
/** Las plantillas de viaje dicen «apto para viajar»: con «No apto» el certificado impreso decía lo contrario (seguridad del paciente). */
const NO_APTO = 'Marcaste «No apto», pero este texto dice que está apto para viajar. Escribe por qué no puede viajar.';
function diceApto(f: FormCert, bd: OpcionesCert['plantillas']) {
  if (f.tipo !== 'viaje' || f.aptoViaje) return false;
  if (esGenerico(f, bd)) return true;
  return afirmaApto(f.cuerpo) || (!['es', 'en'].includes(f.idioma) && f.cuerpo.includes(plantillaDe(f, bd).split(/[.,。、]/)[0]!.trim()));
}
const reposoMalo = (f: FormCert) => { const n = Number(f.diasRep); return f.tipo === 'laboral' && f.incap && !!f.diasRep.trim() && !(Number.isInteger(n) && n >= 1 && n <= 365); };
/** Lo que falta o no vale antes de guardar, por campo. Solo se revisan los signos que van en el certificado. */
export function erroresCert(f: FormCert, edicion: boolean, bd: OpcionesCert['plantillas']): ErroresCert {
  const e: ErroresCert = {};
  const faltan = porLlenarCert(f.cuerpo);
  if (diceApto(f, bd)) e.cuerpo = f.cuerpo.trim() ? NO_APTO : 'Escribe por qué no puede viajar.';
  else if (faltan.length) e.cuerpo = `Falta completar en el texto: ${faltan.join(', ')}.`;
  if (reposoMalo(f)) e.diasRep = 'Debe estar entre 1 y 365.';
  if (!edicion && !f.pac) e.pac = 'Elige el paciente.';
  if (!f.med) e.med = 'Elige el médico emisor.';
  if (!edicion && f.cofirma && !f.cofirmante) e.cofirmante = 'Elige el co-firmante o apaga la co-firma.';
  else if (!edicion && f.cofirma && f.cofirmante === f.med?.id) e.cofirmante = 'Tiene que ser otro médico.';
  if (vigenciaMala(f)) e.vigCustom = 'Escribe entre 1 y 3650 días.';
  const revisar = (['ta_s', 'ta_d', 'fc', 'resp', 'peso', 'talla'] as const).filter((k) => (k === 'peso' || k === 'talla' ? f.antroIncluir : f.svIncluir));
  for (const k of revisar) { const [min, max] = rangoCert(SIGNO[k], f.unidad), n = Number(f[k]); if (f[k].trim() && !(n >= min && n <= max)) e[k] = `Debe estar entre ${min} y ${max}.`; }
  return e;
}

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
    // Apagados no van: guardados, volvían marcados al editar y salían en el PDF
    ...(f.svIncluir ? { sv_ta_sistolica: f.ta_s, sv_ta_diastolica: f.ta_d, sv_fc: f.fc, sv_resp: f.resp } : { sv_ta_sistolica: '', sv_ta_diastolica: '', sv_fc: '', sv_resp: '' }),
  };
  if (f.antroIncluir) {
    const raw = parseFloat(f.peso) || 0;
    p.sv_peso = (f.unidad === 'lbs' && raw > 0 ? +(raw * 0.453592).toFixed(2) : raw) || ''; p.sv_peso_unidad = f.unidad; p.sv_talla = f.talla;
  } else { p.sv_peso = ''; p.sv_peso_unidad = 'lbs'; p.sv_talla = ''; }
  if (f.tipo === 'laboral') Object.assign(p, { ...(f.incap ? { diagnostico: f.dx, fecha_inicio: f.fi, fecha_fin: f.ff, reposo_dias: f.diasRep } : { diagnostico: '', fecha_inicio: '', fecha_fin: '', reposo_dias: '' }), apto: '1' });
  else if (f.tipo === 'viaje') p.apto = f.aptoViaje ? '1' : '0';
  else if (f.tipo === 'academico') Object.assign(p, { diagnostico: f.dx, fecha_inicio: f.fi, fecha_fin: f.ff, apto: '1' });
  else p.apto = '1';
  return p;
}
