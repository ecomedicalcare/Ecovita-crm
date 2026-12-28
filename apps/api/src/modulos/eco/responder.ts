import { PANTALLAS_RECORRIDO, conNombre, preguntarEcoSchema, opinarEcoSchema, esSuperAdmin, tieneAlgunPermiso, type AccionEco, type InicioEco, type PedidoEco, type PermisoPedido, type RespuestaEco, type TemaEco } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ahoraRd, hoyRd, puede, type Quien } from '../agenda/comun';
import type { Periodo } from './fechas';
import { SUGERIDOS, TEMAS, moduloDePagina, temaPorId } from './guia';
import { decidir, indexar, leer, puntuar, type Indice, type Lectura, type Tema } from './motor';
import { leerOrden, type Orden } from './ordenes';
import { ajustesRecorridos } from './recorridos-ajustes';
import { anotar, anotarElegido, anotarOpinion, claveDe, frasesEnsenadas } from './registro';
import { normalizar } from './texto';
import { nombreEco } from './voz-ajustes';
import { vestir } from './voz-firma';

/** eco-1 · De la pregunta a la respuesta: entender → revisar el permiso → contestar (o preguntar cuál, o decir que no sabe). */
const suModulo = (q: Quien, t: Tema) =>
  t.soloSuper ? esSuperAdmin(q.claims.rol) : !t.permiso || tieneAlgunPermiso(q.claims.permisos, q.claims.rol, (Array.isArray(t.permiso) ? t.permiso : [t.permiso]) as PermisoPedido[]) || !!t.roles?.includes(q.claims.rol ?? '');
export const puedeTema = (q: Quien, t: Tema) => suModulo(q, t) && (!t.cifra || puede(q, t.cifra));
/** Lo que falta se dice sin adelantar nada de la respuesta. */
const SIN_PERMISO = 'Tu usuario no tiene permiso para esto. Si lo necesitas, pídelo a quien administra los usuarios.';
const SIN_CIFRAS = 'Esa información solo se la doy a quien tiene el permiso. Si la necesitas, pídela a quien administra los usuarios.';
const boton = (t: Tema): TemaEco => ({ id: t.id, titulo: t.titulo });
export const visibles = (q: Quien, ids: readonly string[] = []) => ids.flatMap((id) => { const t = temaPorId.get(id); return t && puedeTema(q, t) ? [boton(t)] : []; });

let indice: { clave: string; ix: Indice } | null = null;
export async function indiceActual(): Promise<Indice> {
  const extra = await frasesEnsenadas(), clave = JSON.stringify(extra);
  if (indice?.clave !== clave) indice = { clave, ix: indexar(TEMAS, extra) };
  return indice.ix;
}

const SALUDO = /^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|saludos|que tal)( eco)?$/;
const GRACIAS = /^(muchas |mil )?(gracias|ok|okey|listo|perfecto|entendido|excelente)( eco| gracias)?$/;

/** «¿Dónde están las ventas?», «entrar a Nómina»: quiere llegar a la pantalla. */
const IR = /^(eco )?(donde (esta|estan|queda|quedan)|entrar|entra|abrir|abre|abreme|ir|llevame|quiero (entrar|ir|abrir))\b/;
const CORTESIAS = new Set(['general.saludo', 'general.gracias']);

export type Cuerpo = Omit<RespuestaEco, 'turno' | 'voz'>;
/** Lo que Eco pregunta en voz alta, sin decir de quién se habla: en la recepción se oye. */
const VOZ_FALTA = (p: PedidoEco) => (p.que === 'paciente_crear' ? (!p.nombre ? '¿Cómo se llama?' : !p.apellido ? '¿Cuál es el apellido?' : !p.telefono ? '¿Cuál es el teléfono?' : '¿Es mujer u hombre?')
  : p.que === 'cita_crear' ? (!p.paciente ? '¿Para quién es la cita?' : !p.estudio ? '¿Qué se va a hacer?' : p.medico === null ? '¿Con quién?' : '¿Para cuándo?') : p.que === 'cita_mover' ? '¿Para cuándo la muevo?' : 'Me falta un dato.');
/** Lo que se lee en voz alta: la respuesta sin su título, que es un rótulo (eco-15), o solo un aviso si la respuesta nombra a un paciente. */
export const hablado = (c: Cuerpo, tema: string | null) => (c.propuesta ? 'Lo tengo listo. Revísalo en la pantalla y dime si lo hago.' : c.pendiente ? (/\?$/.test(c.titulo) ? VOZ_FALTA(c.pendiente) : `${c.titulo}. Mira la pantalla.`) : c.elegir ? 'Hay varias. Elige una en la pantalla.' : c.resultado === 'respuesta' && tema && temaPorId.get(tema)?.reservado ? 'La respuesta está en la pantalla.' : `${c.resultado === 'respuesta' && c.texto ? '' : `${c.titulo}. `}${c.texto.replaceAll('**', '')}${c.pasos.length ? ' Te dejo los pasos en la pantalla.' : ''}`);
export const vacia: Omit<Cuerpo, 'resultado' | 'titulo' | 'texto'> = { pasos: [], acciones: [], opciones: [], relacionadas: [] };

/** eco-17 · Una pantalla para hacer algo («Nuevo estudio», «Caja»), o su recorrido, solo se le ofrece a quien puede abrirla. */
const abrePantalla = (q: Quien, a: AccionEco) => {
  const k = a.tipo === 'recorrido' ? a.clave : a.tipo === 'ir' ? Object.entries(PANTALLAS_RECORRIDO).find(([, p]) => p.ruta === a.ruta)?.[0] : null, t = k && k in PANTALLAS_RECORRIDO && temaPorId.get(`recorrido.${k}`);
  return !t || puedeTema(q, t);
};

export async function contestar(q: Quien, t: Tema, l: Pick<Lectura, 'periodo' | 'dudosa' | 'mias'> = { periodo: null, dudosa: false, mias: false }): Promise<Cuerpo> {
  if (!puedeTema(q, t)) {
    return { ...vacia, resultado: 'sin_permiso', titulo: t.titulo, texto: t.cifra ? SIN_CIFRAS : SIN_PERMISO };
  }
  const periodo: Periodo | null = l.periodo;
  // Un botón a un módulo que la persona no ve sería un «no tienes permiso»
  const nombre = await nombreEco(), { apagados } = await ajustesRecorridos();
  let texto = conNombre(t.texto, nombre), acciones = (t.acciones ?? []).filter((a) => { const m = (a.tipo === 'modulo' || (a.tipo === 'recorrido' && a.clave)) && temaPorId.get(`modulo.${a.clave}`); return !(a.tipo === 'recorrido' && a.clave && apagados.includes(a.clave)) && (!m || puedeTema(q, m)) && abrePantalla(q, a); });
  if (t.id.startsWith('recorrido.') && !acciones.length) return { ...vacia, resultado: 'respuesta', titulo: t.titulo, texto: 'Ese recorrido está apagado. Pregúntame lo que necesites del módulo.' };
  // Nunca la cifra de hoy si preguntaron por otro día
  if (t.dato && l.dudosa) return { ...vacia, resultado: 'respuesta', titulo: t.titulo, texto: 'No entendí de qué fecha hablas. Dímela así: «mañana», «el viernes», «28 de diciembre», «este mes» o «del 1 al 5 de enero».' };
  if (t.dato) {
    try {
      texto = (await t.dato(q, periodo, l.mias)).replace(/([ap]\. m\.(?:\*\*)?)\./g, '$1');
      // Si preguntó por un día, el botón abre la Agenda en ese día
      if (periodo && t.modulo === 'agenda') acciones = acciones.map((a) => (a.tipo === 'ir' && a.ruta === '/agenda' ? { ...a, ruta: `/agenda?dia=${periodo.desde}` } : a));
    } catch (e) {
      console.error(`[eco] ${t.id}`, (e as Error).message);
      texto = 'No pude leer ese dato ahora mismo. Inténtalo de nuevo en un momento.';
    }
  }
  return { resultado: 'respuesta', titulo: t.titulo, texto, pasos: (t.pasos ?? []).map((p) => conNombre(p, nombre)), acciones, opciones: [], relacionadas: visibles(q, t.relacionadas), ...(t.cifra === 'puede_eco_finanzas' && { dinero: true }) };
}

/** «Oye Aura, ¿cuántas citas hay?» y «gracias, Aura»: el nombre elegido se lee como «Eco». Sin saludo ni coma puede ser un paciente. */
export function sinNombre(texto: string, nombre: string): string {
  if (nombre === 'Eco') return texto;
  const n = nombre.replace(/[^\p{L} ]/gu, '.');
  return texto.replace(new RegExp(`^((?:hola|oye|hey|buen[oa]s(?: d[ií]as| tardes| noches)?|gracias)[ ,]+)${n}(?!\\p{L})`, 'iu'), '$1Eco').replace(new RegExp(`^${n}(?=\\s*,)`, 'iu'), 'Eco');
}

async function entender(q: Quien, pregunta: string, modulo: string | null): Promise<{ cuerpo: Cuerpo; tema: string | null }> {
  const texto = sinNombre(pregunta, await nombreEco()), norm = normalizar(texto);
  const cortesia = SALUDO.test(norm) ? 'general.saludo' : GRACIAS.test(norm) ? 'general.gracias' : null;
  if (cortesia) return { cuerpo: await contestar(q, temaPorId.get(cortesia)!), tema: cortesia };
  const ix = await indiceActual(), clave = claveDe(texto);
  // Lo que se le enseñó tal cual manda sobre cualquier parecido
  const fija = (await frasesEnsenadas()).find(([, f]) => claveDe(f) === clave), tf = fija && temaPorId.get(fija[0]);
  if (tf) return { cuerpo: await contestar(q, tf, leer(texto, ix, hoyRd())), tema: tf.id };
  const l = leer(texto, ix, hoyRd()), puntos = puntuar(l, ix, modulo);
  // Lo que no puede ver no compite con lo que sí: solo se dice «sin permiso» si era claramente eso
  const d = decidir(puntos, (t) => puedeTema(q, t), IR.test(norm));
  if (d.tipo === 'respuesta') return { cuerpo: await contestar(q, d.tema, l), tema: d.tema.id };
  const opciones = d.tipo === 'opciones' ? d.temas.filter((t) => puedeTema(q, t)) : [];
  if (opciones.length) {
    return { tema: null, cuerpo: { ...vacia, resultado: 'opciones', titulo: '¿Cuál de estas?', texto: opciones.length === 1 ? 'No estoy seguro de haberte entendido. ¿Es esto?' : 'Tu pregunta puede ser una de estas:', opciones: opciones.map(boton) } };
  }
  return { tema: null, cuerpo: { ...vacia, resultado: 'no_entendida', titulo: 'Eso todavía no me lo sé',
    texto: 'Ya anoté tu pregunta para que me la enseñen. Prueba a decirla con otras palabras, o elige una de estas:', opciones: visibles(q, SUGERIDOS[modulo ?? ''] ?? SUGERIDOS.general).slice(0, 4) } };
}

export async function preguntar(q: Quien, cuerpo: unknown): Promise<RespuestaEco> {
  const i = preguntarEcoSchema.parse(cuerpo), modulo = moduloDePagina(i.pagina);
  if ('tema' in i) {
    const t = temaPorId.get(i.tema);
    if (t) {
      if (i.turno) await anotarElegido(q, i.turno, t.id);
      const c = await contestar(q, t);
      return vestir({ ...c, voz: hablado(c, t.id), turno: await anotar(q, { resultado: c.resultado, tema: t.id, modulo, texto: null }) }, t.id);
    }
    // Un botón de una versión anterior de la guía
    return { ...vacia, turno: null, voz: 'Ese tema cambió.', resultado: 'no_entendida', titulo: 'Ese tema cambió', texto: 'Escríbeme la pregunta y te lo busco.' };
  }
  // eco-6: una orden («recuérdame…») o la tarea o cita elegida: Eco propone y espera el «Sí, hazlo»
  const orden = 'pedido' in i ? i.pedido : leerOrden(sinNombre(i.texto, await nombreEco()), ahoraRd()), ctx = 'texto' in i ? i.contexto : undefined;
  if (orden || ctx?.pedido) {
    const { elegida, ordenar, seguir } = await import('./acciones');
    // eco-13: «el jueves a las 3» contesta lo que Eco preguntó, salvo que sea claramente otra pregunta
    const r = 'pedido' in i ? await elegida(q, i.pedido) : orden ? await ordenar(q, orden as Orden, ctx) : await seguir(q, ctx!, i.texto, async () => {
      const norm = normalizar(i.texto), ix = await indiceActual();
      return SALUDO.test(norm) || GRACIAS.test(norm) || decidir(puntuar(leer(i.texto, ix, hoyRd()), ix, modulo)).tipo === 'respuesta';
    });
    if (r) {
      await anotar(q, { resultado: r.cuerpo.resultado, tema: r.tema, modulo, texto: null });
      const solo = !r.cuerpo.propuesta && !r.cuerpo.pendiente && !r.cuerpo.elegir;
      // El texto de una orden puede nombrar a alguien; el título, no
      return { ...r.cuerpo, voz: solo ? `${r.cuerpo.titulo}. Mira la pantalla.` : hablado(r.cuerpo, null), turno: null };
    }
  }
  if ('pedido' in i) throw new HttpError(400, 'Escribe tu pregunta.', 'texto');
  const { cuerpo: c, tema } = await entender(q, i.texto, modulo);
  // Lo que se contesta a medio registro puede ser un nombre que todavía no está en Pacientes: no se guarda
  if (tema && CORTESIAS.has(tema)) return vestir({ ...c, voz: hablado(c, tema), turno: null }, tema);
  return vestir({ ...c, voz: hablado(c, tema), turno: ctx?.pedido && !tema ? null : await anotar(q, { resultado: c.resultado, tema, modulo, texto: i.texto }) }, tema);
}

export async function opinar(q: Quien, cuerpo: unknown) {
  const i = opinarEcoSchema.parse(cuerpo);
  if (!(await anotarOpinion(q, i.turno, i.sirvio, i.pregunta))) throw new HttpError(404, 'Esa respuesta ya no está.', 'turno');
  return { ok: true };
}

export async function inicio(q: Quien, pagina: string): Promise<InicioEco> {
  const modulo = moduloDePagina(pagina), nombre = await nombreEco();
  const propias = visibles(q, SUGERIDOS[modulo ?? '']), lista = propias.length ? propias : visibles(q, SUGERIDOS.general);
  return { modulo, sugerencias: lista.slice(0, 5).map((t) => ({ ...t, titulo: conNombre(t.titulo, nombre) })) };
}
