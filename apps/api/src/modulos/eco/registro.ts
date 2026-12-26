import type { ResultadoEco } from '@ecovita/shared';
import { ej, sel, uno } from '@/lib/pg';
import type { Quien } from '../agenda/comun';
import { desconocida, limpiarPregunta, normalizar, palabrasDe } from './texto';

/** eco-1 · Lo que Eco anota: el tema que contestó y, solo si no supo, la pregunta ya limpia. Se borra a los 90 días. */
const DIAS = 90;
/** Junta las preguntas que dicen lo mismo («¿cómo exporto la nómina?» y «exportar nomina»). */
export const claveDe = (limpia: string) => (palabrasDe(limpia).sort().join(' ') || normalizar(limpia)).slice(0, 200);

/** Quita los datos personales. Las palabras que Eco no conoce se comparan con los nombres de los pacientes. */
export async function limpiar(texto: string): Promise<string> {
  const p = [...new Set(normalizar(texto).split(' ').filter(desconocida))].slice(0, 40);
  if (!p.length) return limpiarPregunta(texto);
  const f = await sel<{ p: string }>(`SELECT p FROM unnest(:p::text[]) AS p WHERE EXISTS (SELECT 1 FROM clinico.pacientes x
      WHERE p = ANY (string_to_array(sistema.sin_tildes(x.nombre || ' ' || coalesce(x.apellido, '')), ' ')))`, { p });
  return limpiarPregunta(texto, new Set(f.map((x) => x.p)));
}
export const purgar = () => ej(`DELETE FROM sistema.eco_preguntas WHERE creado_en < now() - interval '${DIAS} days'`);

export async function anotar(q: Quien, r: { resultado: ResultadoEco; tema: string | null; modulo: string | null; texto: string | null }): Promise<number | null> {
  // La pregunta solo hace falta para enseñarla (no la supo o dudó)
  try {
    const limpia = r.texto && (r.resultado === 'no_entendida' || r.resultado === 'opciones') ? await limpiar(r.texto) : null;
    const f = await uno<{ id: number }>(`INSERT INTO sistema.eco_preguntas (usuario_id, resultado, tema, modulo, pregunta, clave)
      VALUES (:uid, :resultado, :tema, :modulo, :pregunta, :clave) RETURNING id`,
      { uid: q.uid, resultado: r.resultado, tema: r.tema, modulo: r.modulo, pregunta: limpia, clave: limpia ? claveDe(limpia) : null });
    const id = Number(f?.id) || null;
    if (id && id % 50 === 0) await purgar();
    return id;
  } catch (e) {
    // Sin la tabla (migración pendiente) o con la base ocupada, Eco contesta igual
    console.error('[eco] no se pudo anotar la pregunta', (e as Error).message);
    return null;
  }
}

/** Dudó y la persona tocó una opción: es la pista para enseñarle esa pregunta. Solo sobre las suyas. */
export const anotarElegido = (q: Quien, turno: number, tema: string) =>
  ej(`UPDATE sistema.eco_preguntas SET elegido = :tema WHERE id = :turno AND usuario_id = :uid AND resultado = 'opciones'`, { tema, turno, uid: q.uid }).catch(() => 0);

/** eco-7: la IA halló el tema de una pregunta que Eco no supo. Queda de sugerencia para enseñársela y que la próxima salga gratis. */
export const anotarTemaIa = (q: Quien, turno: number, tema: string) =>
  ej('UPDATE sistema.eco_preguntas SET elegido = :tema WHERE id = :turno AND usuario_id = :uid AND elegido IS NULL', { tema, turno, uid: q.uid }).catch(() => 0);

/** 👍 / 👎 de quien preguntó. Con «no sirvió» se guarda la pregunta (limpia) para poder corregirla. */
export const anotarOpinion = async (q: Quien, turno: number, sirvio: boolean, texto: string) => {
  const limpia = !sirvio && texto ? await limpiar(texto) : null;
  return ej(`UPDATE sistema.eco_preguntas SET sirvio = :s, pregunta = coalesce(pregunta, :p), clave = coalesce(clave, :c) WHERE id = :turno AND usuario_id = :uid`,
    { s: sirvio, p: limpia, c: limpia ? claveDe(limpia) : null, turno, uid: q.uid });
};

let guardadas: { en: number; filas: [string, string][] } | null = null;
/** Frases enseñadas [tema, frase]; se releen cada minuto para que otro proceso las vea. */
export async function frasesEnsenadas(): Promise<[string, string][]> {
  if (guardadas && Date.now() - guardadas.en < 60_000) return guardadas.filas;
  try {
    const f = await sel<{ tema: string; frase: string }>('SELECT tema, frase FROM sistema.eco_frases WHERE deleted_at IS NULL ORDER BY id');
    guardadas = { en: Date.now(), filas: f.map((x) => [x.tema, x.frase]) };
  } catch {
    guardadas = { en: Date.now(), filas: guardadas?.filas ?? [] };
  }
  return guardadas.filas;
}
export const olvidarFrases = () => { guardadas = null; };
