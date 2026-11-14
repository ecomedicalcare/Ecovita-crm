import { pgConfigurado, q } from '@/lib/pg';
import { estadoEsquema, type EstadoMigracion } from './esquema';
import { CLINICO, SISTEMA } from './mapas/clinico';
import { AGENDA } from './mapas/gen/agenda';
import { CONTABILIDAD } from './mapas/gen/contabilidad';
import { DOCUMENTOS } from './mapas/gen/documentos';
import { FINANZAS } from './mapas/gen/finanzas';
import { HISTORIA } from './mapas/gen/historia';
import { INVENTARIO } from './mapas/gen/inventario';
import { PACS } from './mapas/gen/pacs';
import { SEGURIDAD } from './mapas/seguridad';
import { ajustarContadores, crearRefs, copiar } from './motor';
import { contarMy, hayTablaMy } from './mysql';
import type { Mapa, ResultadoMapa } from './tipos';

/**
 * Áreas de la copia, en el orden en que deben correr (cada una depende de las anteriores por sus llaves foráneas).
 * pg-1a (a mano): seguridad, sistema y núcleo clínico. pg-1b (generadas con tools/pg/generar.py): el resto.
 * Hay referencias circulares (una factura apunta a su cita y la cita a su asiento): «Copiar todo» hace dos pasadas.
 */
export const AREAS: { clave: string; titulo: string; mapas: Mapa[] }[] = [
  { clave: 'seguridad', titulo: 'Seguridad: usuarios y permisos', mapas: SEGURIDAD },
  { clave: 'sistema', titulo: 'Sistema: configuración y bitácora', mapas: SISTEMA },
  { clave: 'clinico', titulo: 'Clínico: empresas, médicos y pacientes', mapas: CLINICO },
  { clave: 'contabilidad', titulo: 'Contabilidad: cuentas, asientos, bancos, caja chica y gastos', mapas: CONTABILIDAD },
  { clave: 'finanzas', titulo: 'Finanzas: estudios y servicios, NCF, caja y facturas', mapas: FINANZAS },
  { clave: 'inventario', titulo: 'Inventario: artículos y movimientos', mapas: INVENTARIO },
  { clave: 'agenda', titulo: 'Agenda: citas, pagos, espera, tareas y calendario', mapas: AGENDA },
  { clave: 'historia', titulo: 'Historia clínica, evaluaciones y notas de evolución', mapas: HISTORIA },
  { clave: 'documentos', titulo: 'Documentos médicos: indicaciones, recetas, certificados y médico-legales', mapas: DOCUMENTOS },
  { clave: 'pacs', titulo: 'PACS: estudios, archivos, informes y plantillas', mapas: PACS },
];

export interface EstadoMigracionGeneral {
  configurado: boolean;
  conexion: { ok: boolean; version?: string; base?: string; usuario?: string; zona?: string; error?: string };
  esquema: EstadoMigracion[];
  areas: { clave: string; titulo: string; tablas: { clave: string; titulo: string; origen: string; destino: string; enMysql: number | null }[];
    ultima: { inicio: string; fin: string | null; ok: boolean | null; informe: ResultadoMapa[] } | null }[];
}

export async function estado(): Promise<EstadoMigracionGeneral> {
  const r: EstadoMigracionGeneral = { configurado: pgConfigurado(), conexion: { ok: false }, esquema: [], areas: [] };
  if (!r.configurado) return r;
  try {
    const [v] = await q<{ version: string; base: string; usuario: string; zona: string }>(
      "SELECT current_setting('server_version') AS version, current_database() AS base, current_user AS usuario, current_setting('TimeZone') AS zona");
    r.conexion = { ok: true, ...v };
    r.esquema = await estadoEsquema();
  } catch (e) {
    r.conexion = { ok: false, error: (e as Error).message };
    return r;
  }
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
