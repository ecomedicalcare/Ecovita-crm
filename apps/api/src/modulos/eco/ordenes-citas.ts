import { cedulaValida } from '@ecovita/shared';
import { separar, sacarCuando, type Cuando } from './cuando';
import { normalizar } from './texto';

/**
 * eco-13 · Leer «mueve la cita de Rosa para el jueves a las 3», «agéndale una sonografía a Juan mañana» o «registra un paciente
 * nuevo, Juan Pérez, teléfono 809…». Aquí solo se entiende lo que se dijo: buscar a quién y revisar el horario es de acciones-citas.ts.
 */
export type OrdenCita =
  /** `este` = «agéndale…», la persona de la que se venía hablando. `resto` trae juntos el paciente y el estudio. */
  | ({ que: 'cita_crear'; este: boolean; medico: string | null } & Cuando)
  | { que: 'cita_mover' | 'cita_cancelar'; este: boolean; proxima: boolean; cual: Cuando; a: Cuando }
  | ({ que: 'paciente_crear' } & DatosPaciente);
export interface DatosPaciente { nombre: string; apellido: string; telefono: string; cedula: string; sexo: 'M' | 'F' | null }

const CITA = '(?:la |mi |una |otra |un |el )?(?:nueva )?(proxima |siguiente )?(?:cita|turno)\\b';
const CREAR = new RegExp(`^(?:(?:crea|agenda|pon|haz|reserva|registra|anota|aparta|programa|saca)(r)?(?:me|le|nos)? ${CITA}(?: nueva)?|nueva cita\\b|agenda (?=(?:a|al|un|una|otra) )|agendar (?=(?:a|al|un|una|otra) )|(?:agenda|reserva|aparta|programa)(?:r?)le\\b)`);
const VERBO_MOVER = '(?:mueve|mover|pasa|pasar|cambia|cambiar|pospon|posponer|aplaza|aplazar|reprograma|reprogramar|reagenda|reagendar|adelanta|adelantar|atrasa|atrasar|corre|correr)';
const MOVER = new RegExp(`^${VERBO_MOVER}(?:me|le)? (?:(?:la |el )?(?:hora|dia|fecha) (?:de|a) )?${CITA}`);
const MOVERLA = new RegExp(`^${VERBO_MOVER}l[ao]\\b`);
const CANCELAR = new RegExp(`^(?:cancela|cancelar|anula|anular|suspende|suspender)(?:me|le)? ${CITA}`);
const CANCELARLA = /^(?:cancela|cancelar|anula|anular|suspende|suspender)l[ao]\b/;
const PACIENTE = /^(?:(?:registra|crea|agrega|anade|inscribe|anota|haz|pon)r?(?:me)? (?:a )?(?:un |una |otro |otra |al |el |la )?(?:nuev[oa] )?paciente\b(?: nuev[oa]\b)?|nuev[oa] paciente\b)/;
const LARGAS = 'una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce';
/** «De las 10» y «para las 3» también son la hora de una cita. */
const conHora = (t: string) => t.replace(new RegExp(`\\b(?:de|para) (las?) (?=\\d|(?:${LARGAS})\\b)`, 'gi'), 'a $1 ');
const nada: Cuando = { resto: '', fecha: null, hora: null, sinTurno: false, vaga: false };
export const cuandoCita = (t: string, ahora: string) => (t.trim() ? sacarCuando(conHora(t), ahora) : nada);
const desde = (t: string, k: number) => { const p = separar(t); return k >= p.length ? '' : t.slice(p[k]!.ini); };
const cuantas = (t: string) => (t.trim() ? t.trim().split(' ').length : 0);

/** «De Rosa del martes 10 para el jueves a las 3»: hasta dónde se dice cuál y desde dónde, para cuándo. */
export function partir(t: string, ahora: string): { cual: Cuando; a: Cuando } {
  const p = separar(t), destino = (k: number) => { const c = cuandoCita(desde(t, k).replace(/^al /i, 'el '), ahora); return !c.resto && (c.fecha || c.hora || c.vaga) ? c : null; };
  const corte = (k: number, c: Cuando) => ({ cual: cuandoCita(k ? t.slice(0, p[k]!.ini) : '', ahora), a: c });
  for (let k = p.length - 1; k >= 0; k--) if (p[k]!.n === 'para') { const c = destino(k); if (c) return corte(k, c); }
  for (let k = p.length - 1; k >= 0; k--) if (p[k]!.n === 'al') { const c = destino(k); if (c) return corte(k, c); }
  for (let k = 0; k < p.length; k++) {
    // «La de mañana a las 10»: lo que sigue a «de» dice cuál es
    if (/^(?:de|del)$/.test(p[k]!.n) || /^(?:de|del)$/.test(p[k - 1]?.n ?? '') || (/^(?:las?|el)$/.test(p[k - 1]?.n ?? '') && /^(?:de|del)$/.test(p[k - 2]?.n ?? ''))) continue;
    const c = destino(k); if (c) return corte(k, c);
  }
  return { cual: cuandoCita(t, ahora), a: nada };
}

const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los', 'san', 'santa', 'y']);
/** Segundos nombres comunes: en «Ana María Pérez» el apellido es uno; en «Rosa Pérez Díaz», dos. */
const SEGUNDOS = new Set(('maria jose luis antonio manuel miguel carlos alberto rafael ramon francisco javier enrique eduardo alejandro andres daniel david gabriel ernesto emilio julio cesar juan pablo pedro jesus angel alfredo arturo '
  + 'altagracia mercedes isabel carolina elena cristina alexandra beatriz patricia josefina milagros esther elizabeth luisa teresa victoria laura paola gabriela daniela sofia fernanda del_carmen').split(' '));
export function separarNombre(t: string): Pick<DatosPaciente, 'nombre' | 'apellido'> {
  const grupos: string[] = [];
  let suelto = '';
  for (const w of t.trim().split(/\s+/).filter(Boolean)) {
    const n = normalizar(w), bien = w === w.toLocaleLowerCase('es') && !PARTICULAS.has(n) ? w.charAt(0).toLocaleUpperCase('es') + w.slice(1) : PARTICULAS.has(n) && grupos.length ? w.toLocaleLowerCase('es') : w;
    if (PARTICULAS.has(n) && grupos.length) { suelto += `${bien} `; continue; }
    grupos.push(suelto + bien); suelto = '';
  }
  const k = grupos.length < 3 ? 1 : grupos.length > 3 || SEGUNDOS.has(normalizar(grupos[1]!).replace(/ /g, '_')) ? 2 : 1;
  return { nombre: grupos.slice(0, k).join(' '), apellido: grupos.slice(k).join(' ') };
}

/** Por voz un teléfono llega como «8.09, 555-1234»: solo cuentan los dígitos. */
export function leerNumeros(t: string): Pick<DatosPaciente, 'telefono' | 'cedula'> & { sin: string } {
  let telefono = '', cedula = '';
  const sin = t.replace(/\+?\d[\d\s.,()-]*\d/g, (x, i: number) => {
    const d = x.replace(/\D/g, ''), dice = /c[eé]dula[^\d]*$/i.test(t.slice(0, i));
    if (d.length === 11 && !cedula && (dice || !/^1(?:809|829|849)/.test(d))) { cedula = `${d.slice(0, 3)}-${d.slice(3, 10)}-${d.slice(10)}`; return ', '; }
    if ((d.length === 10 || (d.length === 11 && d.startsWith('1'))) && !telefono) { telefono = d.slice(-10).replace(/^(...)(...)/, '$1-$2-'); return ', '; }
    return x;
  });
  return { telefono, cedula, sin };
}
export const leerSexo = (n: string): 'M' | 'F' | null => (/\b(?:mujer|femenin[oa]|hembra|dama|senora|nina)\b/.test(n) ? 'F' : /\b(?:hombre|masculino|varon|caballero|senor|nino)\b/.test(n) ? 'M' : null);
export const cedulaBuena = (c: string) => !c || cedulaValida(c.replace(/\D/g, ''));

const ANTES_NOMBRE = /^[\s,;:.]*(?:(?:que )?se llama|llamad[oa]|de nombre|con (?:el )?nombre(?: de)?|(?:su |el )?nombre(?: es)?|es)\s+/i;
const CORTA_NOMBRE = /[,;:.]|\s(?=(?:con|y|su|de sexo|sexo|tel[eé]fono|tel|celular|cel|c[eé]dula|n[uú]mero|whatsapp|mujer|hombre|masculino|femenin[oa]|var[oó]n|hembra)(?:\s|[,.;:]|$))/i;
export const soloNombre = (t: string) => {
  const s = t.replace(/^[\s,;:.]+/, '').replace(ANTES_NOMBRE, '').split(CORTA_NOMBRE)[0]!.trim();
  return /^[\p{L}\p{M}' -]{2,120}$/u.test(s) && !leerSexo(normalizar(s)) && !/^(?:con|telefono|celular|cedula|sexo)$/.test(normalizar(s)) ? s : '';
};
export function leerPaciente(t: string): DatosPaciente {
  const { telefono, cedula, sin } = leerNumeros(t);
  return { ...separarNombre(soloNombre(sin)), telefono, cedula, sexo: leerSexo(normalizar(sin)) };
}

/** «…con la doctora Marta Díaz de sonografía»: el médico es lo que va hasta el siguiente enlace. */
const MEDICO = /(?:^|\s)con (?:el |la )?(?:doctora?|dra?|m[eé]dic[oa])\b\.?\s+((?:(?!(?:para|por|a|el|la|de)\s)[\p{L}\p{M}]+\s*){1,3})/iu;

/** `s` es la frase sin tildes y sin cortesía; `t`, la misma como se escribió; `pide` = «¿puedes mover…?», que también es una orden. */
export function leerOrdenCita(s: string, t: string, pide: boolean, ahora: string): OrdenCita | null {
  // «Mover una cita» a secas es un tema de la guía, no una orden
  const infinitivo = /^(?:\w+[aei]r)(?:me|le|l[ao]|nos)?\b/.test(s) && !pide;
  if (infinitivo || /\blista de espera\b/.test(s)) return null;
  const resto = (m: RegExpExecArray) => desde(t, cuantas(m[0]));

  const pac = PACIENTE.exec(s);
  if (pac) { const d = leerPaciente(resto(pac)); return d.nombre || d.telefono || d.cedula ? { que: 'paciente_crear', ...d, sexo: d.sexo ?? (/\b(?:una|la) (?:nueva )?paciente|paciente nueva\b|^nueva\b/.test(pac[0]) ? 'F' : null) } : null; }

  const crea = CREAR.exec(s);
  if (crea) {
    let r = resto(crea);
    const med = MEDICO.exec(r);
    if (med) r = `${r.slice(0, med.index)} ${r.slice(med.index + med[0].length)}`;
    const c = cuandoCita(r, ahora), este = /le$/.test(crea[0].trim().split(' ')[0]!);
    if (!este && !c.resto && !c.fecha && !c.hora && !c.vaga && !med) return null;
    return { que: 'cita_crear', este, medico: med?.[1]?.trim() ?? null, ...c };
  }
  for (const [que, re, suelta] of [['cita_mover', MOVER, MOVERLA], ['cita_cancelar', CANCELAR, CANCELARLA]] as const) {
    const m = re.exec(s), el = m ? null : suelta.exec(s);
    if (!m && !el) continue;
    const r = resto((m ?? el)!), x = que === 'cita_mover' ? partir(r, ahora) : { cual: cuandoCita(r, ahora), a: nada }, proxima = !!m?.[1];
    const algo = (c: Cuando) => !!(normalizar(c.resto) || c.fecha || c.hora || c.vaga);
    if (el) return algo(x.cual) && que === 'cita_mover' ? null : { que, este: true, proxima: false, ...x };
    return proxima || algo(x.cual) || algo(x.a) ? { que, este: false, proxima, ...x } : null;
  }
  return null;
}
