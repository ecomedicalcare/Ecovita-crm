import { BANCO_IA, BIBLIOTECA_IA } from '@ecovita/shared';
import { NOMBRES_COMUNES } from '../eco/nombres';
import { MESES, TAMBIEN_PALABRA, TRATO, UNEN, palabras, tapar, type Palabra, type Tapado } from '../eco/tapar';
import { normalizar } from '../eco/texto';

/**
 * Plan de mejoras de la IA, ronda 1 · Lo que se le tapa a la IA en un informe. Como en Eco, salen sin nombres, correos, cédulas
 * ni teléfonos, pero un informe está lleno de palabras que también son apellidos («paredes», «cuello», «espinal») y de nombres
 * de signos y clasificaciones («Murphy», «Bosniak»): esas solas no se tapan, o la IA dejaría de entender el hallazgo. El
 * nombre y los documentos del paciente del estudio se conocen y se tapan siempre.
 */
export interface Identidad { nombre: string; apellido: string; cedula: string; pasaporte: string }
const CASOS = BANCO_IA.flatMap((c) => [c.tipo, c.pedido, c.indicacion ?? '']), GUIAS = BIBLIOTECA_IA.flatMap((g) => [g.titulo, g.fuente, g.texto, ...g.claves]);
/** Palabras de un informe, aunque alguien se apellide así, y nombres propios de signos, medidas y clasificaciones. */
export const CLINICAS: ReadonlySet<string> = new Set([...[...CASOS, ...GUIAS].flatMap((t) => palabras(t).map((p) => p.n)),
  ...('cuello cabeza cola cuerpo cara brazo mano pie pierna rodilla hombro codo cadera espalda pecho seno senos mama mamas pared paredes luz vaso vasos canal espinal medula columna costilla costillas lobulo lobulos istmo '
  + 'higado vesicula bazo pancreas rinon rinones vejiga prostata utero ovario ovarios tiroides corazon aorta vena venas porta arteria arterias pulmon pulmones cerebro hueso huesos tendon tendones ligamento menisco talon talones '
  + 'derecho derecha izquierdo izquierda superior inferior anterior posterior medio media medial lateral central interno interna externo externa alto alta bajo baja mayor menor grande corto corta largo larga recto recta grueso gruesa delgado delgada plano plana '
  + 'blanco blanca negro negra gris rojo claro clara moreno normal leve moderado severo agudo cronico simple sano sana bueno buena libre libres franco franca caliente frio fria maduro tierno '
  + 'hospital clinica centro plaza calle avenida laboratorio servicio sala unidad engrosada engrosadas engrosado engrosados regular regulares lisa lisas integra integras edad sexo uterino '
  + 'femenino femenina masculino masculina hombre mujer varon nino nina adulto adulta embarazada gestante feto fetal nuevo nueva primero segundo tercero campo campos corona angulo borde bordes puente cruz arco valle monte ventana foco focos sombra sol luna estrella rosa flor '
  + 'murphy douglas morrison doppler crohn bosniak fleischner hashimoto graves baker rolando wilson hodgkin paget perthes legg calve osgood schlatter kaposi cushing addison barrett budd chiari arnold meckel hirschsprung wirsung santorini vater oddi cooper poupart spiegel '
  + 'nissen killian zenker schatzki winslow riedel glisson couinaud gerota bowman henle bartholin skene naboth gartner muller wolff turner down edwards patau marfan ehlers danlos potter graaf galeazzi monteggia colles smith barton bennett jones lisfranc chopart segond '
  + 'bankart hill sachs perkin shenton hilgenreiner graf achilles aquiles quervain dupuytren morton charcot hoffa blount scheuermann schmorl modic cobb pfirrmann reiser outerbridge goutallier kellgren lawrence ficat garden gleason gartland weber salter harris mason '
  + 'fazekas fisher hunt hess aspects willis silvio monro galeno labbe trolard magendie luschka varolio broca wernicke parkinson alzheimer huntington virchow robin dandy walker blake kerley hampton westermark swan ganz hounsfield ghon ranke kohn caplan wegener takayasu '
  + 'kawasaki horton raynaud buerger couvelaire asherman stein leventhal meigs krukenberg brenner sertoli leydig peyronie cowper cloquet hesselbach petit bochdalek morgagni treitz lieberkuhn peyer mallory weiss caroli mirizzi klatskin courvoisier rokitansky aschoff luschke '
  + 'valsalva trendelenburg hutch whitaker robson bellini randall brodel grynfelt warthin sjogren mikulicz stensen wharton kiel hurthle plummer riedl likert ellis hadlock naegele apgar bishop page simpson teichholz mayo').split(' '), ...TRATO]);
const comun = (n: string) => NOMBRES_COMUNES.has(n) && !CLINICAS.has(n);
/** Después de estas va una persona, aunque su apellido sea también una palabra clínica o el nombre de un signo («Dr. Wilson»). */
const TITULO = new Set('dr dra sr sra srta lic licda ing don dona doctor doctora senor senora senorita'.split(' ')), ABREVIADO = /^(?:dr|dra|sr|sra|srta|lic|licda|ing)$/;
const FAMILIA = new Set('madre padre esposo esposa hijo hija hermano hermana tutor tutora abuela abuelo tia tio'.split(' '));
const LUGAR = /^(?:santo domingo|puerto plata|san (?:juan|francisco|pedro|cristobal|jose)(?: de \w+)?|santiago(?: de \w+)?|la romana)$/;
/** «Paciente Hipertenso», «Diabética», «Politraumatizado»: un antecedente, no un nombre. Los nombres corrientes con esa forma (Mónica) ya se conocen. */
export const ADJETIVO = /(?:[iao]s|ic|ad|id|iv|ens|ent)[oa]s?$|(?:al|ente|ante|able)s?$/;
/** Una letra de diferencia: «Yokasty» por «Yokasti». */
function casi(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 6 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.length === b.length ? a.slice(i + 1) === b.slice(i + 1) : a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

/** Los nombres de una línea, tal como están escritos. `mio`: las palabras del nombre del paciente del estudio. */
export function deLinea(t: string, pac: ReadonlySet<string>, mio: readonly string[]): string[] {
  const ps = palabras(t), out: string[] = [];
  // Un informe escrito todo en mayúsculas: ahí la mayúscula no dice nada
  const largas = ps.filter((p) => p.w.length > 3), gritada = largas.length > 2 && largas.filter((p) => p.w === p.w.toUpperCase()).length > largas.length * 0.6;
  const mayus = (p: Palabra) => p.mayus && !gritada, clinica = (p: Palabra) => CLINICAS.has(p.n);
  const suya = (p: Palabra) => mio.some((m) => m === p.n ? m.length > 2 || p.mayus : p.mayus && !clinica(p) && casi(m, p.n));
  const persona = (p: Palabra) => suya(p) || (!clinica(p) && (pac.has(p.n) || NOMBRES_COMUNES.has(p.n)));
  const entre = (k: number) => t.slice(ps[k - 1]!.hasta, ps[k]!.desde), pegada = (k: number) => k < ps.length && (/^(?:[ \t]*|[-\u2010-\u2015])$/.test(entre(k)) || (ps[k - 1]!.w.length === 1 && /^\.[ \t]*$/.test(entre(k))));
  const pareja = (i: number, vale: (p: Palabra) => boolean) => pegada(i + 1) && mayus(ps[i]!) && mayus(ps[i + 1]!) && vale(ps[i]!) && vale(ps[i + 1]!);
  for (let i = 0; i < ps.length; i++) {
    const a = ps[i]!, antes = ps[i - 1];
    if (UNEN.has(a.n) || (MESES.test(a.n) && !suya(a))) continue;
    const titulo = !!antes && TITULO.has(antes.n) && !a.corte && (mayus(a) || ABREVIADO.test(antes.n)) && !TITULO.has(a.n);
    const dicho = (p: Palabra) => !clinica(p) && !ADJETIVO.test(p.n);
    const trato = titulo || (!!antes && (TRATO.has(antes.n) || FAMILIA.has(antes.n)) && mayus(a) && (a.corte ? /^\s*[,:]\s*$/.test(entre(i)) && pareja(i, dicho) : dicho(a) || (pegada(i + 1) && mayus(ps[i + 1]!) && dicho(ps[i + 1]!))));
    // «Xiomaris Pérez»: el nombre raro se reconoce por el apellido que le sigue. «Rosa Delgado»: dos palabras corrientes juntas y con mayúscula
    const abre = pegada(i + 1) && mayus(a) && !clinica(a) && mayus(ps[i + 1]!) && persona(ps[i + 1]!), dos = pareja(i, (p) => NOMBRES_COMUNES.has(p.n) || TAMBIEN_PALABRA.has(p.n)) && NOMBRES_COMUNES.has(a.n);
    if (!persona(a) && !abre && !dos && !trato) continue;
    let j = dos ? i + 1 : i;
    for (let k = j + 1; pegada(k) && k - j <= 3; k++) {
      const s = ps[k]!;
      if (UNEN.has(s.n)) continue;
      if (persona(s) || (mayus(s) && (titulo || !clinica(s)))) j = k; else break;
    }
    const grupo = ps.slice(i, j + 1).filter((p) => !UNEN.has(p.n)), inicio = !antes || /[.;:!?\n]/.test(entre(i)), sigue = ps[j + 1];
    // La palabra sola del apellido del paciente que también es clínica: «Paredes refiere» sí; «Paredes engrosadas» y «paredes», no
    const sola = suya(a) ? !clinica(a) || (mayus(a) && !(inicio && sigue && (clinica(sigue) || UNEN.has(sigue.n))))
      : comun(a.n) ? a.mayus || !TAMBIEN_PALABRA.has(a.n) : pac.has(a.n) && mayus(a) && !inicio;
    const va = trato || (grupo.length === 1 ? sola : grupo.some((p) => suya(p) || comun(p.n)) || grupo.every(mayus));
    if (va && (trato || grupo.some(suya) || !LUGAR.test(normalizar(t.slice(a.desde, ps[j]!.hasta))))) out.push(t.slice(a.desde, ps[j]!.hasta));
    if (va) i = j;
  }
  return out;
}

/** Tapa los pedidos de un informe. Si la base no contesta, falla y no sale nada. */
export function taparClinico(propios: readonly string[], ajenos: readonly string[], e: Identidad): Promise<Tapado> {
  const mio = [...new Set(normalizar(`${e.nombre} ${e.apellido}`).split(' '))].filter((n) => n.length > 1 && !UNEN.has(n));
  return tapar(propios, ajenos, { documentos: [e.cedula, e.pasaporte], fechas: true, buscar: async (t, pac) => t.split('\n').flatMap((l) => deLinea(l, pac, mio)) });
}
