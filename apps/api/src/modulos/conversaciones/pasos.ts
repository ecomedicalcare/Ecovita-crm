import { formatoTelefono, type ConfigReserva } from '@ecovita/shared';
import { normalizar } from '../eco/texto';
import { decirDia, decirHora, dinero } from '../recepcion/frases';
import { recortar, type OpcionChat, type Saliente } from './formato';

/**
 * Ronda 5 (Carlos, 1-ene-2027) · Lo que dice y entiende la reserva dentro de WhatsApp, Instagram y Messenger. Puro: se prueba sin base ni red.
 * El estado vive en el servidor; un botón viejo no confirma lo que ya cambió, porque lleva el día y la hora que enseñaba.
 */
export type Paso = 'nombre' | 'tel' | 'seguro' | 'hora' | 'resumen' | 'e_nombre' | 'e_tel' | 'dato' | 'cual' | 'mia' | 'cancelar' | 'dia' | 'mover';
export interface EstadoCita {
  paso: Paso; /** Cuándo empezó o siguió, en milisegundos: caduca solo. */ en: number;
  item: number; fecha: string; hora: string; nombre?: string; tel?: string; ars?: number; seguro?: string; turno?: string;
  /** «Mi cita»: las que ya demostró que son suyas, y la que eligió. */
  ids?: number[]; id?: number;
}
const DURA_MS = 2 * 3600_000, VERIFICADA_MS = 30 * 60_000;
/** Aquí escribe su nombre, su teléfono o su seguro: nada de eso va a la IA. */
export const PIDE_DATO = new Set<Paso>(['nombre', 'tel', 'seguro', 'e_nombre', 'e_tel', 'dato']);
const DE_MI_CITA = new Set<Paso>(['cual', 'mia', 'cancelar', 'dia', 'mover']);
/** El estado que sigue valiendo: dos horas para reservar, 30 minutos después de confirmar el dato de una cita. */
export const vigente = (e: EstadoCita | undefined, ahora = Date.now()): EstadoCita | null => (e && ahora - e.en < (DE_MI_CITA.has(e.paso) ? VERIFICADA_MS : DURA_MS) ? e : null);

const PALABRA = /^\p{L}[\p{L}'’.-]*$/u;
/** Saludos, cortesías y parentescos: «buenas tardes» o «para mi hija» tienen dos palabras, pero no son un nombre. */
const NO_ES_NOMBRE = new Set(('buenas buenos tardes noches dias gracias favor mi mis su sus mas esta estoy bien si no ok okay hola listo perfecto vale ahora ahorita luego despues mejor hija hijo mama papa madre padre esposa esposo hermana hermano abuela abuelo '
  + 'tia tio suegra suegro nieta nieto senor senora un una que con por ella ellos eso ese yo usted emergencia ayuda').split(' '));
/** «Me llamo Ana Pérez», «a nombre de Ana Pérez» → «Ana Pérez»; null si no es un nombre con apellido. */
export function nombreDe(texto: string): string | null {
  const t = texto.replace(/[¡!,;:]/g, ' ').replace(/^\s*(hola\s+)?(yo )?(me llamo|mi nombre es|es para|a nombre de|para|soy|es)\s+/iu, '').replace(/[.\s]+$/u, '').replace(/\s+/g, ' ').trim(), p = t.split(' ');
  return t.length <= 80 && p.length >= 2 && p.length <= 7 && p.every((x) => PALABRA.test(x) && !NO_ES_NOMBRE.has(normalizar(x))) && !esPregunta(texto) ? t : null;
}
/** Pregunta u orden en medio de la reserva: la contestan las reglas y la reserva sigue abierta. */
export const esPregunta = (t: string) => /[?¿]/.test(t) || /^(cuanto|cuanta|que|donde|cual|como|cuando|quien|puedo|tienen|aceptan|hacen|necesito|quiero|quisiera|deseo|a que|hay|busco|dame|deme|ver|hablar|cambiar|cancelar)\b/.test(normalizar(t));
export const esDejar = (t: string) => /^(salir|cancelar|cancela|cancelalo|dejalo|dejelo|olvidalo|olvidelo|ya no|no quiero|no gracias|mejor no|no reservar)\b/.test(normalizar(t)) && normalizar(t).split(' ').length <= 4;
export const telefonoEscrito = (t: string): string | null => { const d = t.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''); return d.length === 10 ? d : null; };

const ENLACE = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y']);
/** ¿Es la misma persona? Nombre y apellido: dos palabras iguales y ninguna escrita que no esté en la cita; o todas las de la cita y hasta dos más. */
export function mismoNombre(escrito: string, guardado: string): boolean {
  const a = [...new Set(normalizar(escrito).split(' ').filter((x) => x.length > 1 && !ENLACE.has(x)))], b = new Set(normalizar(guardado).split(' ').filter((x) => x.length > 1 && !ENLACE.has(x)));
  const comunes = a.filter((x) => b.has(x)).length;
  return comunes >= 2 && (comunes === a.length || (comunes === b.size && a.length <= b.size + 2));
}

const sobre = (e: EstadoCita) => `${e.item}:${e.fecha}:${e.hora}`;
export const botonConfirmar = (e: EstadoCita) => `ok:${sobre(e)}`;
const op = (id: string, titulo: string, detalle?: string): OpcionChat => ({ id: `c:${id}`, titulo, ...(detalle && { detalle }) });
export const cuando = (fecha: string, hora: string) => `${decirDia(fecha)} a las ${decirHora(hora)}`;
const SIN_SEGURO = op('sin', 'Sin seguro');
type Cfg = Pick<ConfigReserva, 'servicios' | 'ars' | 'clinica'>;

/** La pregunta de cada paso de la reserva. `base`: la dirección de Ecognia, para el aviso de privacidad. */
export function preguntar(cfg: Cfg, e: EstadoCita, perfil: string, base: string, enWhatsapp: boolean): Saliente {
  const s = cfg.servicios.find((x) => x.id === e.item), m = (texto: string, opciones: OpcionChat[] = []): Saliente => ({ texto, opciones });
  const yo = nombreDe(perfil), soy = yo && yo.length <= 20 ? [op('yo', yo)] : [];
  switch (e.paso) {
    case 'nombre': return m(`${s?.nombre}, ${cuando(e.fecha, e.hora)}\n\n¿A nombre de quién es la cita? Escriba nombre y apellido de la persona que se va a atender.`, [...soy, op('no', 'No reservar')]);
    case 'e_nombre': return m('¿A nombre de quién le anoto en la lista de espera? Escriba nombre y apellido.', [...soy, op('no', 'No anotarme')]);
    case 'tel': case 'e_tel': return m('¿A qué teléfono le puede llamar la clínica? Escriba los 10 dígitos. Ejemplo: 809 555 0100.', [op('no', 'Salir')]);
    case 'seguro': return cfg.ars.length <= 8 ? m('¿Va a usar seguro médico?', [SIN_SEGURO, ...cfg.ars.map((a) => op(`ars:${a.id}`, a.nombre))]) : m('¿Va a usar seguro médico? Escriba el nombre de su ARS o toque «Sin seguro».', [SIN_SEGURO]);
    case 'resumen': return m([`Revise su cita:`, [`Servicio: ${s?.nombre}`, `Día: ${cuando(e.fecha, e.hora)}`, `Paciente: ${e.nombre}`, `Teléfono: ${formatoTelefonoLibre(e.tel ?? '')}`, `Seguro: ${nombreArs(cfg, e)}`, s && s.precio > 0 ? `Precio sin seguro: ${dinero(s.precio)}` : ''].filter(Boolean).join('\n'),
      `Al confirmar acepta el aviso de privacidad${base ? ` (${base}/privacidad)` : ''}${enWhatsapp ? ' y que le recordemos la cita por WhatsApp' : ''}.`].join('\n\n'), [op(botonConfirmar(e), 'Confirmar'), op('hora', 'Cambiar la hora'), op('no', 'No reservar')]);
    default: return m('');
  }
}
const nombreArs = (cfg: Cfg, e: EstadoCita) => (e.ars ? cfg.ars.find((a) => a.id === e.ars)?.nombre : e.seguro ? `${e.seguro} (la clínica lo confirma)` : '') || 'Sin seguro';
/** Un número de aquí, con su formato; el de otro país, completo. */
export const formatoTelefonoLibre = (t: string) => (t.length === 10 ? formatoTelefono(t) : t ? `+${t}` : '');

/** Lo que se le recuerda cuando pregunta otra cosa a media reserva. */
export const RECORDAR: Partial<Record<Paso, string>> = {
  nombre: 'Su reserva sigue abierta: escriba nombre y apellido para continuar, o «salir» para dejarla.', tel: 'Su reserva sigue abierta: escriba su teléfono para continuar, o «salir» para dejarla.',
  seguro: 'Su reserva sigue abierta: escriba su seguro o «sin seguro» para continuar.', resumen: 'Su reserva sigue sin confirmar: escriba «sí» para confirmarla o «salir» para dejarla.',
  hora: 'Su reserva sigue abierta: toque una hora para continuar.', e_nombre: 'Para anotarle en la lista de espera, escriba nombre y apellido.', e_tel: 'Para anotarle en la lista de espera, escriba su teléfono.',
  cual: 'Toque la cita que quiere ver.', mia: 'Su cita sigue igual: escriba «cambiar la hora» o «cancelar» si quiere moverla o cancelarla.', dia: 'Su cita sigue igual: toque una hora para cambiarla.',
  cancelar: 'Su cita no se ha cancelado: escriba «sí» para cancelarla o «no» para dejarla.', mover: 'Su cita no se ha cambiado: escriba «sí» para cambiarla o «no» para dejarla.',
  dato: 'Para ver su cita, escriba nombre y apellido del paciente.',
};

/** Lo último: la cita, qué hacer antes de venir y cómo llegar. */
export function despedida(cfg: Cfg, e: EstadoCita, estado: string, enlace: string, enWhatsapp: boolean): Saliente {
  const s = cfg.servicios.find((x) => x.id === e.item), k = cfg.clinica;
  const mapa = k.direccion ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${k.nombre}, ${k.direccion}`)}` : '';
  return { opciones: [], texto: [estado === 'confirmada' ? 'Listo, su cita está confirmada.' : 'Listo, su cita quedó registrada. La clínica le llamará para confirmarla.',
    `${s?.nombre}\n${cuando(e.fecha, e.hora)}\nPaciente: ${e.nombre}`, s?.preparacion && `Preparación: ${recortar(s.preparacion, 350)}`, k.direccion && `Dirección: ${recortar(k.direccion, 150)}\n${mapa}`,
    enWhatsapp && 'Si necesita cambiarla o cancelarla, escriba «cambiar mi cita».'].filter(Boolean).join('\n\n'), ...(enlace && { enlace: { titulo: 'Ver mi cita', url: enlace } }) };
}
export const opcion = op;
