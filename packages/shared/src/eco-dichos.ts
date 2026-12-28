/**
 * eco-15 (Carlos, 27-dic-2026) · Lo que Eco dice de memoria: el saludo al abrirlo y la despedida de un recorrido. Son frases fijas para que
 * suenen al instante con cualquier voz, también en el celular (tools/grabar-voz.mjs las graba). `{n}` es el nombre de quien
 * entró: solo se escribe en la pantalla, nunca se manda a una voz de fuera.
 */
export const FRASES_ECO = {
  dia: 'Hola, {n}. Buenos días. ¿Qué quieres saber?',
  tarde: 'Hola, {n}. Buenas tardes. ¿Qué quieres saber?',
  noche: 'Hola, {n}. Buenas noches. ¿Qué quieres saber?',
  vuelve_1: 'Aquí estoy, {n}. ¿Qué quieres saber?',
  vuelve_2: 'Dime, {n}. ¿En qué te ayudo?',
  vuelve_3: 'Hola de nuevo, {n}. ¿Qué necesitas?',
  vuelve_4: 'Cuéntame, {n}. ¿Qué buscamos?',
  toque_1: 'Dime, {n}. ¿En qué puedo ayudarte?',
  toque_2: '¿Qué quieres saber, {n}?',
  toque_3: 'Pregúntame lo que necesites, {n}.',
  sirvio: '¡Gracias! Cuando quieras repetirlo, está en Recorridos.',
  no_sirvio: 'Gracias por decírmelo. Ya le avisé al administrador para que lo mejoremos.',
  elegir: 'Elige un módulo y te lo enseño.',
} as const satisfies Record<string, string>;
export type DichoEco = keyof typeof FRASES_ECO;
export const CLAVES_FRASE = Object.keys(FRASES_ECO) as [DichoEco, ...DichoEco[]];

/** Como se dice en voz alta: sin el nombre. */
export const fraseDicha = (k: DichoEco): string => FRASES_ECO[k].replace(', {n}', '');
/** Como se escribe: con el nombre, si se conoce. */
export const fraseEscrita = (k: DichoEco, nombre = ''): string => (nombre ? FRASES_ECO[k].replace('{n}', nombre) : fraseDicha(k));

const VUELVE = ['vuelve_1', 'vuelve_2', 'vuelve_3', 'vuelve_4'] as const;
/** La primera vez saluda según la hora; después varía, para no sonar a grabación. `vez` cuenta desde 0. */
export const saludoEco = (hora: number, vez: number): DichoEco =>
  (vez > 0 ? VUELVE[(vez - 1) % VUELVE.length]! : hora >= 5 && hora < 12 ? 'dia' : hora >= 12 && hora < 19 ? 'tarde' : 'noche');
const TOQUE = ['toque_1', 'toque_2', 'toque_3'] as const;
/** eco-16 (Carlos, 28-dic-2026) · Al tocar la esfera pregunta en qué ayuda; nunca dice cifras. */
export const alTocarEco = (vez: number): DichoEco => TOQUE[vez % TOQUE.length]!;
export const respuestaOpinion = (sirvio: boolean): DichoEco => (sirvio ? 'sirvio' : 'no_sirvio');
