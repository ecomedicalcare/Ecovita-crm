import { MARCA } from '../../eco/tapar';
import { conTope } from '../../ia/uso';
import { taparClinico, type Identidad } from '../../ia/tapar-clinico';
import type { ConfigIa } from '../../evaluaciones/ia';
import type { Quien } from '../comun';
import { preguntar, type Pedido } from './proveedor';

/** Las páginas que puede traer una búsqueda, para apartar de más y nunca de menos. */
const PAGINAS = 45_000, BUSQUEDAS = 3, MAX_SALIDA = 8000;
/** Lo más que puede gastar un pedido. ChatGPT no busca en internet aquí. */
export const techoDe = (x: Pedido) => (c: ConfigIa) => {
  const web = !!x.web && c.proveedor !== 'openai', letras = x.system.length + x.turnos.reduce((n, t) => n + t.texto.length, 0);
  return { entrada: Math.ceil(letras / 2.5) + (web ? PAGINAS : 0), salida: x.maxTokens ?? MAX_SALIDA, busquedas: web ? BUSQUEDAS : 0 };
};

/**
 * Plan de mejoras de la IA, ronda 1 · La única salida del asistente del informe: tapa los nombres, cédulas y teléfonos de todo lo
 * que va en la conversación (informe, indicación, mensaje, historial, memoria y plantillas), pasa por el tope de PACS y por la
 * IA de respaldo, y al volver pone los datos reales. `crudo` trae las marcas: sirve para saber si se coló un dato del paciente.
 */
export async function preguntarPacs(q: Quien, c: ConfigIa, quien: Identidad, x: Pedido) {
  const mios = x.turnos.filter((t) => t.rol === 'user'), suyos = x.turnos.filter((t) => t.rol !== 'user');
  const tapado = await taparClinico(mios.map((t) => t.texto), suyos.map((t) => t.texto), quien);
  let m = 0, s = 0;
  const limpio: Pedido = { ...x, turnos: x.turnos.map((t) => ({ rol: t.rol, texto: (t.rol === 'user' ? tapado.propios[m++] : tapado.ajenos[s++])! })) };
  const { r, c: usada } = await conTope({ uid: q.uid, modulo: 'pacs', c, tapados: tapado.cuantos, techo: techoDe(limpio), hacer: (k) => preguntar(k, limpio) });
  return { ...r, c: usada, crudo: r.texto, texto: tapado.devolver(r.texto) };
}
/** Si un texto trae un dato que se tapó. */
export const conMarca = (t: string) => new RegExp(MARCA.source).test(t);
