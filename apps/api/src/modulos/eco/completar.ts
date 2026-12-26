import type { PedidoEco } from '@ecovita/shared';
import { conEstudio, conMedico, conPaciente, esCuerpo } from './acciones-crear';
import type { Cuerpo } from './acciones-comun';
import { cuandoCita, leerNumeros, leerSexo, separarNombre, soloNombre } from './ordenes-citas';
import type { Quien } from '../agenda/comun';
import { normalizar } from './texto';

/**
 * eco-13 · Lo que se contesta a lo que Eco preguntó («el jueves a las 3», «Rosa Pérez», «mejor a las 4»). Solo se toma como
 * respuesta si de verdad completa o corrige el pedido; si no, sigue siendo una pregunta normal.
 */
const PREGUNTA = /^(?:que|como|donde|cuant[oa]s?|cual(?:es)?|quien(?:es)?|cuando|por que|a que|hay|tengo|abre|ve a|llevame|dime|muestra|ensename|ayuda)\b/;
const ANTES = /^(?:(?:no|mejor|pero|y|entonces|ponl[ao]|que sea|seria|es|para)[\s,]+)+(?=\S)/i;

export async function completar(q: Quien, p: PedidoEco, texto: string, ahora: string, falta: boolean): Promise<PedidoEco | Cuerpo | null> {
  const n = normalizar(texto);
  if (!n || /[¿?]/.test(texto) || PREGUNTA.test(n) || n.split(' ').length > 14) return null;
  const limpio = texto.replace(ANTES, '').trim();
  if ('fecha' in p) {
    const c = cuandoCita(limpio.replace(/^al /i, 'el ').replace(/^las? (?=\d|[a-z])/i, 'a las '), ahora);
    if ((c.fecha || c.hora) && !c.resto) return { ...p, fecha: c.fecha ?? p.fecha, hora: c.hora ?? p.hora } as PedidoEco;
  }
  if (!falta) return null;
  if (p.que === 'cita_crear') {
    if (!p.paciente) return conPaciente(q, p, soloNombre(limpio) || limpio);
    if (!p.estudio) return conEstudio(p, limpio);
    if (p.medico === null) return conMedico(p, limpio);
  }
  if (p.que === 'paciente_crear') {
    const { telefono, cedula } = leerNumeros(limpio.replace(/^[^\d]*(?=\d)/, (x) => x)), sexo = leerSexo(n), nombre = soloNombre(limpio);
    if (telefono || cedula) return { ...p, telefono: telefono || p.telefono, cedula: cedula || p.cedula };
    if (p.nombre && p.apellido && p.telefono && sexo) return { ...p, sexo };
    if (!p.nombre && nombre) return { ...p, ...separarNombre(nombre) };
    if (p.nombre && !p.apellido && nombre) return { ...p, apellido: separarNombre(`X ${nombre}`).apellido };
  }
  return null;
}
export { esCuerpo };
