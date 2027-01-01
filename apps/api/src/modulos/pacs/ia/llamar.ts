import { MARCA } from '../../eco/tapar';
import { cfgNum } from '../../acceso/config';
import { conTope, topeMes } from '../../ia/uso';
import { taparClinico, type Identidad } from '../../ia/tapar-clinico';
import type { ConfigIa } from '../../evaluaciones/ia';
import { err, type Quien } from '../comun';
import { preguntar, type Pedido } from './proveedor';
import { sinMarcaPartida, soltador, type Oyente } from './vivo';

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
export const preguntarPacs = (q: Quien, c: ConfigIa, quien: Identidad, x: Pedido) => responder(q, c, quien, x);

type PorPartes = (devolver: (t: string) => string) => { oye: Oyente; fin: () => void };
async function responder(q: Quien, c: ConfigIa, quien: Identidad, x: Pedido, partes?: PorPartes) {
  const mios = x.turnos.filter((t) => t.rol === 'user'), suyos = x.turnos.filter((t) => t.rol !== 'user');
  const tapado = await taparClinico(mios.map((t) => t.texto), suyos.map((t) => t.texto), quien);
  let m = 0, s = 0;
  const limpio: Pedido = { ...x, turnos: x.turnos.map((t) => ({ rol: t.rol, texto: (t.rol === 'user' ? tapado.propios[m++] : tapado.ajenos[s++])! })) };
  const vivo = partes?.(tapado.devolver);
  // La paró antes de que saliera: no se mandó ni se cobra nada
  if (vivo?.oye.senal.aborted) return { texto: '', crudo: '', tokens: 0, entrada: 0, salida: 0, parada: true, c };
  if (vivo) limpio.oye = vivo.oye;
  const dia = await cfgNum('pacs_ia_limite_diario', 20, 1, 1000);
  const topes = { mes: await topeMes('pacs'), dia, dice: { dia: async () => `Límite diario de consultas IA alcanzado (${dia}/día). Se reinicia mañana a las 00:00.` } };
  const { r, c: usada } = await conTope({ uid: q.uid, modulo: 'pacs', c, topes, tapados: tapado.cuantos, techo: techoDe(limpio), hacer: (k) => preguntar(k, limpio) });
  vivo?.fin();
  return { ...r, c: usada, crudo: r.texto, texto: tapado.devolver(r.parada || r.cortada ? sinMarcaPartida(r.texto) : r.texto) };
}

/** Ronda 2 · Lo mismo, por partes: `oye.texto` recibe el texto ya con los datos reales. Pasados 3 minutos se da por perdida. */
const ESPERA = 180_000;
export async function preguntarPacsVivo(q: Quien, c: ConfigIa, quien: Identidad, x: Pedido, oye: Oyente) {
  const corte = AbortSignal.timeout(ESPERA), senal = AbortSignal.any([oye.senal, corte]);
  const r = await responder(q, c, quien, x, (devolver) => { const s = soltador(devolver, oye.texto); return { ...s, oye: { texto: s.texto, busca: () => { s.vaciar(); oye.busca(); }, senal } }; });
  if (r.parada && !oye.senal.aborted) throw err('La IA tardó demasiado en responder. Inténtalo de nuevo.', 504, 'ia_error');
  return r;
}
/** Si un texto trae un dato que se tapó. */
export const conMarca = (t: string) => new RegExp(MARCA.source).test(t);
