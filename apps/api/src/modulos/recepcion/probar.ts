import { pruebaRecepcionSchema, type ResultadoBanco, type RespuestaPrueba } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { permitir } from '@/lib/limites';
import type { Peticion } from '../acceso/registro';
import { ahoraRd, hoyRd, type Quien } from '../agenda/comun';
import { configReserva } from '../agenda/web/publico';
import { configIa } from '../evaluaciones/ia';
import { registrarLog } from '../perfil/registro';
import { leer, quienRecibe, soloSuper } from './ajustes';
import { BANCO, CATALOGO_BANCO, nombreTema, revisar } from './banco';
import type { Entendido } from './entender';
import { decirDia, decirHora } from './frases';
import { interpretar } from './ia';
import { contestar } from './responder';

/** Ronda 4 · Probar la recepcionista desde Configuración, esté encendida o no: contesta igual y no queda en sus cifras. */
function decir(e: Entendido | null): string[] {
  if (!e?.tema) return [];
  const s = e.servicios, t = nombreTema(e.tema);
  return [t.charAt(0).toUpperCase() + t.slice(1), s.length === 1 ? s[0]!.nombre : s.length ? `${s.length} servicios parecidos` : '', e.fecha && decirDia(e.fecha), e.hora && decirHora(e.hora),
    e.turno === 'manana' ? 'en la mañana' : e.turno === 'tarde' ? 'en la tarde' : ''].filter((x): x is string => !!x);
}
export async function probarRecepcion(q: Quien, cuerpo: unknown): Promise<RespuestaPrueba> {
  soloSuper(q);
  const i = leer(pruebaRecepcionSchema.safeParse(cuerpo));
  if (!(await permitir(`recepcion-prueba:${q.uid}`, 30, 60))) throw new HttpError(429, 'Vas muy rápido. Espera un momento.', 'limite');
  const [cfg, c, llama] = await Promise.all([configReserva(), i.ia ? configIa() : null, quienRecibe()]);
  const x = await contestar(cfg, i, llama > 0, { prueba: true, citas: !!cfg.recepcion?.citas, ia: c?.clave ? { c, quien: '', uid: q.uid } : null });
  return { r: x.r, como: x.como, entendio: decir(x.entendio), aviso: x.aviso, clinica: cfg.clinica };
}

/** Pasa el banco de frases con la IA elegida. De cuatro en cuatro; cuesta centavos y entra en el tope de la recepcionista. */
export async function pasarBanco(q: Quien, p: Peticion): Promise<ResultadoBanco> {
  soloSuper(q);
  const c = await configIa();
  if (!c.clave) throw new HttpError(422, 'Falta la clave de una IA. Ponla en Configuración › IA y APIs.', 'ia');
  if (!(await permitir(`recepcion-banco:${q.uid}`, 3, 600))) throw new HttpError(429, 'Ya se probó tres veces en 10 minutos. Espera un poco.', 'limite');
  const ahora = ahoraRd(), hoy = hoyRd(), fallos: ResultadoBanco['fallos'] = [];
  let hechas = 0, caida: Error | null = null;
  for (let n = 0; n < BANCO.length; n += 4) {
    const r = await Promise.all(BANCO.slice(n, n + 4).map((x) => revisar(x, ahora, (e, t) => interpretar({ c, quien: '', uid: q.uid, solo: true }, e, t, { item: 0, fecha: '', turno: '' }, CATALOGO_BANCO, hoy))
      // Una que falle no bota las que ya se pagaron
      .then((y) => { if (y.usoIa) hechas++; return y.fallo; }, (f: Error) => { caida ??= f; return { frase: x.frase, esperado: 'una respuesta', dio: f instanceof HttpError ? f.message : 'La IA no contestó.' }; })));
    fallos.push(...r.flatMap((x) => x ?? []));
  }
  if (caida && !hechas) throw caida;
  const bien = BANCO.length - fallos.length;
  await registrarLog(q.uid, 'probar', 'configuracion', `Recepcionista: ${bien} de ${BANCO.length} frases de prueba bien con la IA`, p);
  return { total: BANCO.length, bien, fallos };
}
