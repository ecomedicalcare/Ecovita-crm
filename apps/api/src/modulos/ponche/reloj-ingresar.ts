import { despacharLuego } from '../avisos/eventos';
import { avisarMarca } from '../avisos/eventos-ponche';
import { deducirTipo, horaDeReloj, tipoDeEstado, type FilaReloj, type Jornada, type ResultadoIngreso } from '@ecovita/shared';
import { ej, sel, tx, uno } from '@/lib/pg';
import { asignaciones, jornadaEn, ZONA } from './comun';
import { ultimaMarca } from './registrar';

/**
 * La entrada única de las marcas de un reloj (pon-3a, R2–R5), venga en vivo (ADMS, API) o de un archivo. Las marcas
 * quedan iguales a las del teléfono y el kiosco: inmutables, con origen 'reloj', y pasan por todo pon-4.
 */
export interface RelojDb { id: number; nombre: string; sucursal_id: number; zona: string; usa_teclas: boolean; conexion: string }
export const COLUMNAS_RELOJ = `id::int, nombre, sucursal_id::int, zona, usa_teclas, conexion`;
/** R4: en vivo, una marca que llega más de 5 minutos después de su hora queda para revisar (como las de sin internet). */
const DESFASE_REVISAR_MS = 5 * 60_000;

const fechaRD = (ms: number) => new Date(ms).toLocaleDateString('en-CA', { timeZone: ZONA });

/** Código → empleado en este reloj: primero el código propio del reloj, después el general (R2). */
async function codigosDe(reloj: number): Promise<Map<string, number>> {
  const m = new Map<string, number>();
  for (const r of await sel<{ c: string; e: number }>(`SELECT codigo_reloj AS c, id::int AS e FROM nomina.empleados
    WHERE codigo_reloj IS NOT NULL AND deleted_at IS NULL AND estado = 'activo'`, {})) m.set(r.c, r.e);
  for (const r of await sel<{ c: string; e: number }>(`SELECT codigo AS c, empleado_id::int AS e FROM nomina.reloj_codigos WHERE reloj_id = :r`, { r: reloj })) m.set(r.c, r.e);
  return m;
}

export async function ingresarMarcas(reloj: RelojDb, filas: FilaReloj[], modo: 'vivo' | 'archivo'): Promise<ResultadoIngreso> {
  const r: ResultadoIngreso = { guardadas: 0, repetidas: 0, sin_dueno: 0, cerradas: 0, mensaje: '' };
  const codigos = await codigosDe(reloj.id);
  const cerrados = await sel<{ d: string; h: string }>(`SELECT to_char(desde, 'YYYY-MM-DD') AS d, to_char(hasta, 'YYYY-MM-DD') AS h
    FROM nomina.asistencia_cierres WHERE estado = 'cerrada'`, {});
  const rebote = ((await uno<{ r: number }>(`SELECT rebote_min AS r FROM nomina.ponche_config WHERE id = 1`, {}))?.r ?? 2) * 60;
  const jornadas = new Map<string, Jornada | null>();
  const jornadaDe = async (emp: number, fecha: string) => {
    const k = `${emp}|${fecha}`;
    if (!jornadas.has(k)) jornadas.set(k, jornadaEn((await asignaciones(fecha, emp))[0], fecha));
    return jornadas.get(k)!;
  };
  const ahora = Date.now();
  let desfase: number | null = null;
  const orden = filas.map((f) => ({ ...f, ms: horaDeReloj(f.hora, reloj.zona) })).filter((f) => Number.isFinite(f.ms)).sort((a, b) => a.ms - b.ms);
  for (const f of orden) {
    const fecha = fechaRD(f.ms);
    // D14: lo ya cerrado no se mueve; si hace falta, se reabre el cierre y se vuelve a subir
    if (cerrados.some((c) => fecha >= c.d && fecha <= c.h)) { r.cerradas++; continue; }
    const emp = codigos.get(f.codigo);
    if (!emp) {
      r.sin_dueno += await ej(`INSERT INTO nomina.marcas_sin_dueno (reloj_id, codigo, hora, estado) VALUES (:r, :c, to_timestamp(:h / 1000.0), :s)
        ON CONFLICT (reloj_id, codigo, hora) DO NOTHING`, { r: reloj.id, c: f.codigo, h: f.ms, s: f.estado });
      continue;
    }
    if (modo === 'vivo' && Math.abs(ahora - f.ms) < 10 * 60_000) desfase = Math.round((f.ms - ahora) / 1000);
    const nueva = await tx(async (c) => {
      await uno(`SELECT id FROM nomina.empleados WHERE id = :e FOR UPDATE`, { e: emp }, c);
      // R3 y R5: la misma marca reenviada, o dos toques seguidos, cuentan una sola vez
      const cerca = await uno(`SELECT 1 FROM nomina.marcas WHERE empleado_id = :e AND (abs(extract(epoch FROM hora - to_timestamp(:h / 1000.0))) < :rb
        OR (reloj_id = :r AND hora = to_timestamp(:h / 1000.0))) LIMIT 1`, { e: emp, h: f.ms, rb: rebote, r: reloj.id }, c);
      if (cerca) return false;
      const ult = await ultimaMarca(emp, f.ms, c);
      // R3: la tecla del reloj solo vale si se marcó que la usa (muchos mandan siempre 0); en la API, quien llama la manda a propósito
      const tecla = reloj.usa_teclas || reloj.conexion === 'api' ? tipoDeEstado(f.estado) : null;
      const tipo = tecla ?? deducirTipo({ ultima: ult?.tipo ?? null, haceMin: ult ? ult.hace / 60 : null,
        jornada: await jornadaDe(emp, ult ? fechaRD(f.ms - ult.hace * 1000) : fecha) });
      const fuera = modo === 'vivo' && ahora - f.ms > DESFASE_REVISAR_MS;
      const ok = (await ej(`INSERT INTO nomina.marcas (empleado_id, tipo, hora, hora_equipo, origen, reloj_id, sucursal_id, fuera_linea)
        VALUES (:e, :t, to_timestamp(:h / 1000.0), to_timestamp(:h / 1000.0), 'reloj', :r, :s, :fl) ON CONFLICT DO NOTHING`,
      { e: emp, t: tipo, h: f.ms, r: reloj.id, s: reloj.sucursal_id, fl: fuera }, c)) > 0;
      if (ok) await avisarMarca(c, emp, tipo, f.ms, 'reloj'); // av-5
      return ok;
    });
    if (nueva) r.guardadas++; else r.repetidas++;
  }
  if (r.guardadas) despacharLuego();
  if (desfase !== null) await ej(`UPDATE nomina.relojes_ponche SET desfase_seg = :d WHERE id = :r`, { d: desfase, r: reloj.id });
  r.mensaje = [`${r.guardadas} marca${r.guardadas === 1 ? '' : 's'} guardada${r.guardadas === 1 ? '' : 's'}`,
    r.repetidas && `${r.repetidas} repetida${r.repetidas === 1 ? '' : 's'}`,
    r.sin_dueno && `${r.sin_dueno} con código sin dueño`,
    r.cerradas && `${r.cerradas} de una quincena con la asistencia cerrada (reábrala y vuelva a subirlas)`].filter(Boolean).join(' · ') + '.';
  return r;
}
