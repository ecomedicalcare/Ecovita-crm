import { sacarCuando, separar } from './cuando';

/** eco-21 · «Recuerda que prefiero…», «olvida lo de las tareas» y «¿qué recuerdas de mí?». Lo que tiene un día («recuerda que mañana…») es una tarea. */
export type OrdenMemoria = { que: 'recuerdo_guardar'; texto: string } | { que: 'recuerdo_olvidar'; resto: string } | { que: 'recuerdos' };

const VER = /^(?:eco )?(?:dime |ensename |muestrame )?(?:que|lo que|cuales)(?: cosas)? (?:recuerdas|sabes|tienes guardado|has aprendido)(?: guardado)? (?:de|sobre) mi$/;
const GUARDA = /^(?:(?:hola|oye|eco|por favor|porfa|quiero que|puedes) )*(?:recuerda|recuerdes|recordar|acuerdate|ten en cuenta|ten presente|no olvides|aprende|aprendete|memoriza)(?: siempre)?(?: de)? que /;
const DESDE = /^(?:(?:oye|eco|por favor) )*(?:de ahora en adelante|a partir de ahora|desde ahora)\b/;
const PREGUNTA = /^(?:hasta|como|donde|cuant[oa]s?|cual(?:es)?|quien(?:es)?|cuando|por que|que|dime|muestra|ensename|hay)\b/;
/** «Olvida lo de…», «olvida que…», «olvida todo lo que sabes de mí». «Olvida eso» o «olvida la cita de Juan» no hablan de la memoria. */
const OLVIDA = /^(?:(?:oye|eco|por favor) )*(?:olvida|olvidate)(?: de)? (?:todo(?: lo que (?:sabes|recuerdas|te dije)(?: de mi)?)?$|lo que (?:sabes|recuerdas)(?: de mi)?$|(?:lo de|que|lo que te dije (?:de|sobre)) )/;
/** «Los lunes no trabajo» y «prefiero…» son costumbres. Lo demás que traiga día u hora, o sea un «tengo que», es una tarea. */
const REPITE = /\b(?:prefiero|me gustan?|cada|todos los|todas las|los (?:lunes|martes|miercoles|jueves|viernes|sabados?|domingos?|fines de semana))\b/;
const PENDIENTE = /^(?:tengo|tenemos|hay|debo|debemos)(?: \w+)? que\b|^(?:debo|debemos) \w+[aei]r\b/;

export const deTodo = (resto: string) => !resto.trim();

/** `tarea` = lo que falta por decir es una tarea con su día: se lee como «recuérdame…». */
export function leerOrdenMemoria(texto: string, ahora: string): OrdenMemoria | { tarea: string } | null {
  const t = texto.replace(/[¿?¡!]/g, ' '), p = separar(t), norm = p.map((x) => x.n).join(' ');
  if (VER.test(norm)) return { que: 'recuerdos' };
  const tras = (dicho: string) => { const n = dicho.trim().split(' ').length; return n >= p.length ? '' : t.slice(p[n]!.ini).trim(); };
  const limpio = (x: string) => { const s = x.replace(/^[\s:,;.]+|[\s:,;.]+$/g, ''); return s.charAt(0).toLocaleUpperCase('es') + s.slice(1); };
  // Dos frases («recuerda que… ¿Cuántas citas hay?») son más de una cosa: no es solo un recuerdo
  if (/[.!?;]\s+\S/.test(texto.replace(/\b([ap])\. ?m\./gi, '$1m').trim())) return null;
  const g = GUARDA.exec(`${norm} `) ?? DESDE.exec(norm);
  if (g) {
    const resto = tras(g[0]);
    if (resto.length < 4) return null;
    const n = separar(resto).map((x) => x.n).join(' ');
    if (DESDE.test(norm) && (PREGUNTA.test(n) || /[¿?]/.test(texto))) return null;
    if (!DESDE.test(norm) && !REPITE.test(n)) { const c = sacarCuando(resto, ahora); if (c.fecha || c.vaga || PENDIENTE.test(n) || (c.hora && !/\b(?:siempre|nunca)\b/.test(n))) return { tarea: `recuérdame ${resto}` }; }
    return { que: 'recuerdo_guardar', texto: limpio(resto).replace(/\s+/g, ' ') };
  }
  const o = OLVIDA.exec(norm);
  return o ? { que: 'recuerdo_olvidar', resto: tras(o[0]) } : null;
}
