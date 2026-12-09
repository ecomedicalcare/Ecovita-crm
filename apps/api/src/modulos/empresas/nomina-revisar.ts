import type { FilaNomina, FilaRevisada, PreviaNomina } from '@ecovita/shared';
import { cedulaValida } from '@ecovita/shared';
import { sel } from '@/lib/pg';

/**
 * Revisión de la nómina antes de importarla (empresas-3, plan-empresas §6.3 y §6.4): valida cada fila (documento con su
 * dígito verificador, fechas, correo), la empareja con el paciente que ya existe por cédula o pasaporte (nunca se crea un
 * paciente repetido) y dice qué se hará con ella: nuevo, vincular, actualizar, mover de otra empresa u omitir.
 */
export const docClave = (v: string) => { const c = v.replace(/[^A-Za-z0-9]+/g, '').toUpperCase(); return c.length >= 5 ? c : ''; };
const SQL_DOC = (col: string) => `upper(translate(coalesce(${col}, ''), '- ./', ''))`;

/** Fecha del Excel: AAAA-MM-DD, DD/MM/AAAA o número de serie de Excel. */
export function fechaNomina(v: string): string | null {
  const t = v.trim();
  if (!t) return null;
  let a = 0, m = 0, d = 0;
  if (/^\d{4}-\d{1,2}-\d{1,2}/.test(t)) [a, m, d] = t.slice(0, 10).split('-').map(Number) as [number, number, number];
  else if (/^\d{1,2}[/-]\d{1,2}[/-]\d{4}$/.test(t)) [d, m, a] = t.split(/[/-]/).map(Number) as [number, number, number];
  else if (/^\d{4,5}(\.\d+)?$/.test(t)) { const x = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(t)) * 864e5); [a, m, d] = [x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate()]; }
  else return null;
  const f = new Date(Date.UTC(a, m - 1, d));
  if (f.getUTCMonth() !== m - 1 || a < 1900 || f.getTime() > Date.now() + 864e5) return null;
  return `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
export const sexoNomina = (v: string): 'M' | 'F' | 'Otro' => { const s = v.trim().toLowerCase(); return s.startsWith('m') ? 'M' : s.startsWith('f') ? 'F' : 'Otro'; };
export const siNo = (v: string) => /^(s[ií]|x|1|true|yes)$/i.test(v.trim());

type Existente = { id: number; clave: string; empresa_id: number | null; empresa: string | null; aqui: boolean };

export async function revisarNomina(empresa: number, filas: FilaNomina[]): Promise<PreviaNomina & { existentes: Map<string, Existente> }> {
  const claves = [...new Set(filas.map((f) => docClave(f.documento)).filter(Boolean))];
  const ex = claves.length ? await sel<Existente>(`SELECT DISTINCT ON (clave) p.id::int, x.clave, p.empresa_id::int, e.nombre AS empresa,
        EXISTS (SELECT 1 FROM ocupacional.empleados m WHERE m.empresa_id = :emp AND m.paciente_id = p.id AND m.estado = 'activo' AND m.deleted_at IS NULL) AS aqui
      FROM clinico.pacientes p
      CROSS JOIN LATERAL (SELECT unnest(ARRAY[${SQL_DOC('p.cedula')}, ${SQL_DOC('p.pasaporte')}]) AS clave) x
      LEFT JOIN ocupacional.empresas e ON e.id = p.empresa_id
     WHERE p.deleted_at IS NULL AND x.clave = ANY(:claves::text[]) ORDER BY x.clave, p.activo DESC, p.id`, { emp: empresa, claves }) : [];
  const existentes = new Map(ex.map((x) => [x.clave, x]));
  const vistos = new Set<string>();
  const out: FilaRevisada[] = filas.map((f) => {
    const errores: string[] = [], avisos: string[] = [];
    const nombre = `${f.nombres.trim()} ${f.apellidos.trim()}`.trim();
    if (!f.nombres.trim()) errores.push('Falta el nombre.');
    if (!f.apellidos.trim()) errores.push('Falta el apellido.');
    const clave = docClave(f.documento);
    if (!clave) errores.push('Falta la cédula o el pasaporte.');
    if (clave && vistos.has(clave)) errores.push('Documento repetido en el archivo.');
    if (clave) vistos.add(clave);
    if (f.nacimiento.trim() && !fechaNomina(f.nacimiento)) avisos.push('Fecha de nacimiento no válida: se omite.');
    if (f.ingreso.trim() && !fechaNomina(f.ingreso)) avisos.push('Fecha de ingreso no válida: se omite.');
    if (f.correo.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.correo.trim())) avisos.push('Correo no válido: se omite.');
    if (f.sexo.trim() && sexoNomina(f.sexo) === 'Otro') avisos.push('Sexo no reconocido (usa M o F).');
    const p = clave ? existentes.get(clave) : undefined;
    // Cédula con dígito verificador malo: si ya es paciente con esa cédula se vincula igual (con aviso); si no, no se crea
    if (/^\d{11}$/.test(clave) && cedulaValida(clave) === false) (p ? avisos : errores).push('La cédula no es válida (dígito verificador).');
    let accion: FilaRevisada['accion'] = errores.length ? 'omitir' : !p ? 'nuevo' : p.aqui ? 'actualizar' : p.empresa_id && p.empresa_id !== empresa ? 'mover' : 'vincular';
    if (accion === 'mover') avisos.push(`Hoy es empleado de ${p!.empresa ?? 'otra empresa'}.`);
    if (accion === 'nuevo' && !f.nacimiento.trim()) avisos.push('Sin fecha de nacimiento.');
    if (errores.length) accion = 'omitir';
    return { fila: f.fila, nombre: nombre || '—', documento: f.documento.trim(), accion, errores, avisos, paciente_id: p?.id ?? null, otra_empresa: accion === 'mover' ? p!.empresa : null };
  });
  const resumen = { nuevo: 0, vincular: 0, actualizar: 0, mover: 0, omitir: 0 };
  for (const r of out) resumen[r.accion]++;
  const docs = [...vistos];
  const [b] = await sel<{ n: number }>(`SELECT count(*)::int AS n FROM ocupacional.empleados m JOIN clinico.pacientes p ON p.id = m.paciente_id
     WHERE m.empresa_id = :emp AND m.estado = 'activo' AND m.deleted_at IS NULL
       AND NOT (${SQL_DOC('p.cedula')} = ANY(:docs::text[]) OR ${SQL_DOC('p.pasaporte')} = ANY(:docs::text[]))`, { emp: empresa, docs });
  return { filas: out, resumen, bajas: b?.n ?? 0, existentes };
}
