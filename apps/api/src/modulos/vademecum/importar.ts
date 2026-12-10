import type { ImportVad } from '@ecovita/shared';
import { ej, sel, tx } from '@/lib/pg';
import { HttpError } from '@/lib/http';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { CAMPOS, txt } from './escribir';

/**
 * Importación masiva. El navegador lee el Excel/CSV y manda las filas; aquí se busca el
 * encabezado en las primeras 15 filas (alias en español e inglés), se validan, se marcan repetidos del archivo y los que
 * ya existen (saltar o actualizar) y, sin `previsualizar`, se guarda TODO o NADA en una transacción.
 */
const MAP: Record<string, string[]> = {
  nombre_comercial: ['nombre_comercial', 'nombre comercial', 'nombre', 'medicamento', 'drug name', 'brand'],
  principio_activo: ['principio_activo', 'principio activo', 'generico', 'dci', 'active ingredient', 'generic'],
  concentracion: ['concentracion', 'dosis', 'strength'],
  forma_farmaceutica: ['forma_farmaceutica', 'forma farmaceutica', 'forma', 'form', 'presentacion', 'presentation'],
  laboratorio: ['laboratorio', 'lab', 'laboratorio titular', 'manufacturer'],
  categoria: ['categoria', 'grupo', 'group', 'therapeutic class', 'clase terapeutica'],
  dosis_usual: ['dosis_usual', 'dosis usual', 'posologia', 'dosage'],
  via_usual: ['via_usual', 'via usual', 'via', 'via de administracion', 'route'],
  frecuencia_usual: ['frecuencia_usual', 'frecuencia usual', 'frecuencia', 'frequency'],
  duracion_usual: ['duracion_usual', 'duracion usual', 'duracion', 'duration'],
  indicaciones: ['indicaciones', 'indicaciones clinicas', 'uses', 'indications'],
  contraindicaciones: ['contraindicaciones', 'contraindications'],
  reacciones_adversas: ['reacciones_adversas', 'reacciones adversas', 'efectos adversos', 'adverse effects'],
  requiere_receta: ['requiere_receta', 'receta', 'requiere receta', 'prescription'],
  es_controlado: ['es_controlado', 'controlado', 'controlled', 'narcotico'],
  activo: ['activo'],
};
const norm = (s: string) => s.trim().replace(/\*+$/, '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[\s_]+/g, ' ').trim();
const bool = (v: string) => ['si', '1', 'yes', 'true', 'x', 'verdadero'].includes(norm(v));
const ALIAS = new Map(Object.entries(MAP).flatMap(([c, l]) => l.map((a) => [norm(a), c] as const)));
const MAX = { nombre_comercial: 200, principio_activo: 200, concentracion: 100, forma_farmaceutica: 60, laboratorio: 150, categoria: 100, dosis_usual: 200, via_usual: 40, frecuencia_usual: 80, duracion_usual: 80 } as Record<string, number>;

export async function importar(uid: number, i: Record<string, unknown>, p: Peticion): Promise<ImportVad> {
  const filas = Array.isArray(i.filas) ? (i.filas as unknown[][]).slice(0, 6000).map((f) => (Array.isArray(f) ? f.map((x) => String(x ?? '')) : [])) : [];
  if (!filas.length) throw new HttpError(400, 'El archivo está vacío.', 'vacio');
  const modo = ['saltar', 'actualizar'].includes(String(i.duplicados)) ? String(i.duplicados) : 'saltar';
  const activar = i.activar !== false;
  let head = -1; let cols = new Map<number, string>();
  for (const [n, f] of filas.slice(0, 15).entries()) {
    const m = new Map<number, string>();
    f.forEach((v, k) => { const c = ALIAS.get(norm(v)); if (c && ![...m.values()].includes(c)) m.set(k, c); });
    if ([...m.values()].includes('nombre_comercial')) { head = n; cols = m; break; }
  }
  if (head < 0) throw new HttpError(400, 'No se encontró la columna «nombre_comercial» en las primeras filas. Usa la plantilla o revisa los encabezados.', 'encabezado');
  const regs: (Record<string, unknown> & { _fila: number; _existe?: number; _estado?: string })[] = [];
  const errores: string[] = [], vistos = new Map<string, number>();
  filas.forEach((f, n) => {
    if (n <= head || !f.some((x) => x.trim())) return;
    const r: Record<string, string> = {};
    cols.forEach((c, k) => { r[c] = (f[k] ?? '').trim(); });
    const pri = norm(r.nombre_comercial ?? '');
    if (pri.startsWith('(') || pri.includes('obligatorio')) return; // fila de descripciones de la plantilla
    const fila = n + 1, nombre = txt(r.nombre_comercial, 200);
    if (!nombre) { errores.push(`Fila ${fila}: falta el nombre comercial.`); return; }
    const clave = norm(`${nombre}|${r.concentracion ?? ''}`);
    if (vistos.has(clave)) { errores.push(`Fila ${fila}: «${nombre}» está repetido en el archivo (ya aparece en la fila ${vistos.get(clave)}).`); return; }
    vistos.set(clave, fila);
    const reg: Record<string, unknown> & { _fila: number } = { _fila: fila };
    for (const [c, m] of Object.entries(MAX)) reg[c] = txt(r[c], m);
    for (const c of ['indicaciones', 'contraindicaciones', 'reacciones_adversas']) reg[c] = String(r[c] ?? '').replace(/<[^>]*>/g, '').slice(0, 5000);
    reg.requiere_receta = r.requiere_receta ? bool(r.requiere_receta) : true;
    reg.es_controlado = bool(r.es_controlado ?? '');
    if (reg.es_controlado) reg.requiere_receta = true;
    regs.push(reg);
  });
  if (!regs.length && !errores.length) throw new HttpError(400, 'El archivo no contiene medicamentos (solo encabezados).', 'vacio');
  // Cuáles ya existen: una sola consulta para todo el archivo (arq-3, N1)
  const ya = new Map((await sel<{ k: number; id: number }>(`SELECT DISTINCT ON (x.k) x.k::int AS k, m.id::int AS id
      FROM unnest(:ns::text[], :cs::text[]) WITH ORDINALITY AS x(n, c, k)
      JOIN documentos.medicamentos m ON m.deleted_at IS NULL AND lower(trim(m.nombre_comercial)) = lower(trim(x.n)) AND lower(trim(coalesce(m.concentracion, ''))) = lower(trim(x.c))
      ORDER BY x.k, m.id`, { ns: regs.map((r) => String(r.nombre_comercial ?? '')), cs: regs.map((r) => String(r.concentracion ?? '')) })).map((x) => [x.k, x.id]));
  regs.forEach((r, k) => {
    r._existe = ya.get(k + 1) ?? 0;
    r._estado = r._existe ? (modo === 'actualizar' ? 'actualizar' : 'duplicado') : 'nuevo';
  });
  const cuenta = (e: string) => regs.filter((r) => r._estado === e).length;
  const base = { filas: regs.length + errores.length, nuevos: cuenta('nuevo'), actualizar: cuenta('actualizar'), duplicados: cuenta('duplicado'), errores: errores.length, detalle_errores: errores.slice(0, 25) };
  if (i.previsualizar) return { previsualizar: true, ...base, columnas: [...cols.values()], muestra: regs.slice(0, 10).map((r) => ({ fila: r._fila, nombre: String(r.nombre_comercial), concentracion: String(r.concentracion),
    principio: String(r.principio_activo), categoria: String(r.categoria), controlado: !!r.es_controlado, estado: String(r._estado) })) };
  const traidos = new Set(cols.values());
  const v = (r: Record<string, unknown>, c: string) => (r[c] === '' ? null : r[c]);
  // Escritura por lotes (arq-3, N1): cada fila viaja como JSON y PostgreSQL la convierte a los tipos de la tabla
  const nuevos = regs.filter((r) => r._estado === 'nuevo').map((r) => Object.fromEntries(CAMPOS.map((k) => [k, v(r, k)])));
  const cambios = regs.filter((r) => r._estado === 'actualizar').map((r) => { // solo se pisan los campos que el archivo trae con contenido
    const set = CAMPOS.filter((k) => traidos.has(k) && (typeof r[k] === 'boolean' || String(r[k] ?? '').trim()));
    return { id: Number(r._existe), j: JSON.stringify(Object.fromEntries(set.map((k) => [k, v(r, k)]))), n: set.length };
  }).filter((x) => x.n || activar);
  const lista = CAMPOS.join(', ');
  await tx(async (c) => {
    for (let i0 = 0; i0 < nuevos.length; i0 += 500) {
      await ej(`INSERT INTO documentos.medicamentos (${lista}, activo, creado_en, fecha_actualizacion)
        SELECT ${lista}, :act, now(), now() FROM jsonb_populate_recordset(NULL::documentos.medicamentos, :j::jsonb)`, { j: JSON.stringify(nuevos.slice(i0, i0 + 500)), act: activar }, c);
    }
    for (let i0 = 0; i0 < cambios.length; i0 += 500) {
      const lote = cambios.slice(i0, i0 + 500);
      await ej(`UPDATE documentos.medicamentos m SET (${lista}, activo, fecha_actualizacion) =
          (SELECT ${CAMPOS.map((k) => `r.${k}`).join(', ')}, CASE WHEN :act THEN true ELSE m.activo END, now() FROM jsonb_populate_record(m, x.j) r)
        FROM unnest(:ids::bigint[], :js::jsonb[]) AS x(id, j) WHERE m.id = x.id`, { ids: lote.map((x) => x.id), js: lote.map((x) => x.j), act: activar }, c);
    }
  });
  const insertados = nuevos.length, actualizados = cambios.length;
  await registrarLog(uid, 'importar', 'vademecum', `Importación: ${insertados} nuevos, ${actualizados} actualizados, ${base.duplicados} duplicados omitidos, ${errores.length} con error`, p);
  return { ...base, insertados, actualizados, msg: `Importación completa: ${insertados} nuevos${actualizados ? `, ${actualizados} actualizados` : ''}, ${base.duplicados} duplicados omitidos${errores.length ? `, ${errores.length} con error.` : '.'}` };
}
