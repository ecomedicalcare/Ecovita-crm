import { IDENTIDAD_DE_FABRICA, fraseDePrueba, fraseDicha, introRecorrido, paraDecir, type ClaveRecorrido, type DichoEco, type IdentidadEco, type MotorVoz, type PasoDicho, type PedirVozEco } from '@ecovita/shared';
import { toast } from '@/kit';
import { bajarAudio } from '../api';
import { CLAVE_IDENTIDAD, pedirIdentidad } from '../identidad';
import { leerConsulta, precargar } from '@/lib/consulta';
import { sinAvance } from './avance';
import { desbloquear, pararAudio, sonar } from './audio';
import { callarEquipo, leerEquipo, vozLocal } from './equipo';
import { calentar, leerGratis, olvidar, puedeEnVivo, rinde } from './gratis';
import { esperarVoz, soltarVoz } from './medidor';

/**
 * eco-9 (Carlos, 26-dic-2026) · Lo que Eco dice en voz alta, con la voz elegida en Configuraciones. Si esa falla (sin internet,
 * llegó a su tope, el equipo es lento), sigue la próxima sin que la persona tenga que hacer nada.
 */
export interface Dicho {
  texto: string;
  /** La API lo firmó: ElevenLabs puede leerlo. */
  firma?: string;
  /** Es un paso de un recorrido: ElevenLabs también puede. */
  recorrido?: { clave: ClaveRecorrido; paso: PasoDicho };
  /** eco-15 · Una frase de memoria: se dice sin el nombre de la persona, aunque en `texto` vaya escrito. */
  frase?: DichoEco;
}
const ORDEN: Record<MotorVoz, readonly MotorVoz[]> = { elevenlabs: ['elevenlabs', 'gratis', 'equipo'], gratis: ['gratis', 'equipo'], equipo: ['equipo', 'gratis'] };
const quien = (): IdentidadEco => leerConsulta<IdentidadEco>(CLAVE_IDENTIDAD) ?? IDENTIDAD_DE_FABRICA;

let turno = 0;
export function callar() {
  turno++;
  pararAudio(); callarEquipo(); olvidar(); soltarVoz(); sinAvance();
}
let luego: ReturnType<typeof setTimeout> | undefined;
/** Al encender la voz, dentro del toque: Safari solo deja sonar lo que empezó con un toque. */
export function prepararVoz() {
  desbloquear();
  precargar(CLAVE_IDENTIDAD, pedirIdentidad, 5 * 60_000);
  // eco-19 (Carlos, 29-dic-2026: «al abrir usa una voz y luego otra»): en una computadora que puede, el modelo se baja al abrir,
  // aunque el equipo traiga voz, para que lo que no está grabado suene con la misma voz elegida. Chrome tarda en decir qué voces
  // trae: se decide un momento después
  clearTimeout(luego);
  luego = setTimeout(() => { if (rinde() || !vozLocal()) void calentar(quien().gratis); }, 2500);
}

/** Lo ya leído por ElevenLabs se repite sin volver a pedirlo. Solo en memoria. */
const oidos = new Map<string, Blob>();
export const olvidarOidos = () => oidos.clear();
async function leerEleven(d: Dicho, velocidad: number, vigente: () => boolean): Promise<boolean> {
  const p: PedirVozEco | null = d.frase ? { frase: d.frase } : d.recorrido ? { recorrido: d.recorrido.clave, paso: d.recorrido.paso } : d.firma ? { texto: d.texto, firma: d.firma } : null;
  if (!p) return false;
  const k = `${quien().serie}|${JSON.stringify(p)}|${d.texto}`, b = oidos.get(k) ?? (await bajarAudio('voz', p));
  if (oidos.size > 40) oidos.clear();
  oidos.set(k, b);
  return !vigente() || sonar(b, velocidad);
}

/** Lee un texto; `alAcabar` se llama siempre y dice si alguna voz pudo. Eso solo se `avisa` a quien acaba de pedir la voz (eco-15: ahora viene encendida). */
export async function leer(d: Dicho, alAcabar: (leido: boolean) => void, avisar = false) {
  callar();
  esperarVoz();
  const id = turno, vigente = () => id === turno;
  // eco-19 · Si la configuración todavía no llegó, se espera por ella: antes la primera frase salía con la voz de fábrica
  const q = leerConsulta<IdentidadEco>(CLAVE_IDENTIDAD) ?? (await pedirIdentidad().catch(() => IDENTIDAD_DE_FABRICA));
  if (!vigente()) return;
  const dicho = paraDecir(d.frase ? fraseDicha(d.frase) : d.texto, q.pronunciacion);
  let leido = false;
  for (const m of ORDEN[q.motor]) {
    if (leido || !vigente()) break;
    leido = await (m === 'elevenlabs' ? leerEleven(d, q.velocidad, vigente) : m === 'equipo' ? leerEquipo(dicho, q.velocidad)
      : leerGratis(dicho, { voz: q.gratis, velocidad: q.velocidad, vigente, unica: !vozLocal() || rinde() })).catch(() => false);
  }
  if (!vigente()) return;
  soltarVoz();
  if (!leido && avisar) toast('error', puedeEnVivo() ? 'No pude leer eso en voz alta. Queda por escrito.' : 'Este equipo no tiene una voz en español instalada. Eso queda por escrito.');
  alAcabar(leido);
}

/** «Escuchar» en Configuraciones: la voz elegida, aunque no se haya guardado, y ninguna otra. Devuelve si sonó. */
export async function probar(x: Pick<IdentidadEco, 'nombre' | 'motor' | 'gratis' | 'velocidad'>, eleven: () => Promise<Blob>, preparando: (si: boolean) => void): Promise<boolean> {
  desbloquear();
  callar();
  const id = turno, vigente = () => id === turno, frase = paraDecir(fraseDePrueba(x.nombre));
  if (x.motor === 'elevenlabs') { const b = await eleven(); return !vigente() || sonar(b, x.velocidad); }
  if (x.motor === 'equipo') return leerEquipo(frase, x.velocidad);
  const con = { voz: x.gratis, velocidad: x.velocidad, vigente, unica: true, preparando };
  // Con un nombre propio la frase no está grabada, y un celular no puede hacerla: se oye la voz con algo que sí está
  return (await leerGratis(frase, con)) || (!puedeEnVivo() && leerGratis(paraDecir(introRecorrido('agenda')), con));
}
