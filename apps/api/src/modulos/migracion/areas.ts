import { q } from '@/lib/pg';
import { estadoBase, type EstadoBase } from '../basedatos/estado';
import { PACIENTES } from './mapas/pacientes';
import { ajustarContadores, crearRefs, copiar } from './motor';
import { contarMy, hayTablaMy } from './mysql';
import type { Mapa, ResultadoMapa } from './tipos';

/**
 * Lo que queda de la copia desde el CRM viejo (lim-1, Carlos 10-dic-2026): solo la ficha de los pacientes, para la copia
 * final del día del corte (30-dic-2026). Las demás áreas se quitaron: Ecognia arranca limpio (docs/modulos/limpio.md).
 * El esquema y la conexión viven en /base-datos (modulos/basedatos).
 */
export const AREAS: { clave: string; titulo: string; mapas: Mapa[] }[] = [
  { clave: 'pacientes', titulo: 'Pacientes: la ficha de cada uno (sin foto ni empresa)', mapas: PACIENTES },
];

export interface EstadoMigracionGeneral extends EstadoBase {
  areas: { clave: string; titulo: string; tablas: { clave: string; titulo: string; origen: string; destino: string; enMysql: number | null }[];
    ultima: { inicio: string; fin: string | null; ok: boolean | null; informe: ResultadoMapa[] } | null }[];
}

export async function estado(): Promise<EstadoMigracionGeneral> {
  const r: EstadoMigracionGeneral = { ...(await estadoBase()), areas: [] };
  if (!r.conexion.ok) return r;
  const corridas = r.esquema.some((m) => m.nombre === '005-migracion' && m.aplicada)
    ? await q<{ area: string; inicio: string; fin: string | null; ok: boolean | null; informe: ResultadoMapa[] }>(
        `SELECT DISTINCT ON (area) area, to_char(inicio AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS inicio,
                to_char(fin AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS fin, ok, informe FROM sistema.migracion_corridas ORDER BY area, inicio DESC`)
    : [];
  for (const a of AREAS) {
    const tablas = [];
    for (const m of a.mapas) tablas.push({ clave: m.clave, titulo: m.titulo, origen: m.origen, destino: m.destino, enMysql: (await hayTablaMy(m.origen).catch(() => false)) ? await contarMy(m.origen) : null });
    const u = corridas.find((c) => c.area === a.clave);
    r.areas.push({ clave: a.clave, titulo: a.titulo, tablas, ultima: u ? { inicio: u.inicio, fin: u.fin, ok: u.ok, informe: u.informe } : null });
  }
  return r;
}

/** Copia un área completa y deja el informe en sistema.migracion_corridas. */
export async function copiarArea(clave: string, usuarioId: number): Promise<{ ok: boolean; informe: ResultadoMapa[] }> {
  const a = AREAS.find((x) => x.clave === clave);
  if (!a) throw new Error('Área desconocida.');
  const [c] = await q<{ id: string }>('INSERT INTO sistema.migracion_corridas (area, usuario_id) VALUES ($1, $2) RETURNING id::text', [clave, usuarioId]);
  const informe: ResultadoMapa[] = [];
  // Las llaves se vuelven a leer en cada tabla: así ven lo que copiaron las anteriores (p. ej. la papelera).
  for (const m of a.mapas) {
    let r = await copiar(m, crearRefs());
    // Tablas que se apuntan a sí mismas (cuenta padre, certificado renovado): una segunda pasada resuelve las que
    // apuntaban a filas que aún no estaban copiadas.
    const propia = Object.values(m.columnas).some((c) => typeof c !== 'string' && c.ref === m.destino);
    if (propia && r.huerfanos.length) r = await copiar(m, crearRefs());
    informe.push(r);
  }
  await ajustarContadores(a.mapas.filter((m) => !m.especial && !m.sinId).map((m) => m.destino));
  const ok = informe.every((x) => !x.error || x.error.includes('no existe en el MySQL'));
  await q('UPDATE sistema.migracion_corridas SET fin = now(), ok = $2, informe = $3 WHERE id = $1', [c!.id, ok, JSON.stringify(informe)]);
  return { ok, informe };
}
