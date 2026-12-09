import { cedulaValida, importarEmpleadosSchema, TIPOS_EMPLEADO, type FilaEmpleado, type ResultadoImportacion } from '@ecovita/shared';
import { ej, tx, uno, type Cliente } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { exigirEditar, validar, type Quien } from './comun';

/**
 * Importar empleados desde Excel o CSV (nom-1). Empareja por cédula o pasaporte:
 * - el que no existe se crea, con su salario de ingreso si viene;
 * - el que existe se actualiza en sus datos de contacto, departamento, cargo y tipo; su salario NO se pisa (los cambios de
 *   salario van por el historial con su motivo), salvo que no tenga ninguno;
 * - departamentos y cargos que no existan se crean con ese nombre.
 * Las filas con error se omiten y se informa por qué. Todo en una transacción.
 */
const fechaDe = (t: string): string | null => {
  const s = t.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!m) return null;
  const f = `${m[3]}-${m[2]!.padStart(2, '0')}-${m[1]!.padStart(2, '0')}`;
  return Number.isNaN(Date.parse(f)) ? null : f;
};
const sexoDe = (t: string) => (/^(m|masc)/i.test(t.trim()) ? 'M' : /^(f|fem)/i.test(t.trim()) ? 'F' : null);
const sinTilde = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const tipoDe = (t: string) => {
  const s = sinTilde(t);
  if (!s) return 'fijo';
  return TIPOS_EMPLEADO.find(([k, n]) => sinTilde(n) === s || k === s.replace(/\s+/g, '_'))?.[0] ?? null;
};
const montoDe = (t: string) => {
  const s = t.replace(/[^\d.,]/g, '').replace(/,/g, '');
  return s ? Number(s) : null;
};

async function idPorNombre(tabla: 'nomina.departamentos' | 'nomina.cargos', nombre: string, cache: Map<string, number>, c: Cliente) {
  const k = `${tabla}:${nombre.toLowerCase()}`;
  if (cache.has(k)) return cache.get(k)!;
  const r = (await uno<{ id: number }>(`SELECT id::int FROM ${tabla} WHERE lower(nombre) = lower(:n) AND deleted_at IS NULL`, { n: nombre }, c))
    ?? (await uno<{ id: number }>(`INSERT INTO ${tabla} (nombre) VALUES (:n) RETURNING id::int`, { n: nombre }, c))!;
  cache.set(k, r.id);
  return r.id;
}

/** Revisa una fila; devuelve el motivo si no sirve. */
function revisar(f: FilaEmpleado): string | null {
  if (!f.documento || !f.nombres || !f.apellidos) return 'Faltan la cédula o el pasaporte, los nombres o los apellidos.';
  const d = f.documento.replace(/\D/g, '');
  if (d.length === 11 && /^[\d-]+$/.test(f.documento) && cedulaValida(d) === false) return 'La cédula no es válida.';
  if (!f.ingreso || !fechaDe(f.ingreso)) return 'Falta la fecha de ingreso o no es una fecha (DD/MM/AAAA).';
  if (f.nacimiento && !fechaDe(f.nacimiento)) return 'La fecha de nacimiento no es una fecha (DD/MM/AAAA).';
  if (tipoDe(f.tipo) === null) return `Tipo de empleado «${f.tipo}» no reconocido.`;
  const m = montoDe(f.salario);
  if (f.salario && (m === null || !Number.isFinite(m) || m < 0)) return 'El salario no es un número.';
  return null;
}

export async function importarEmpleados(q: Quien, i: unknown, p: Peticion): Promise<ResultadoImportacion & { mensaje: string }> {
  exigirEditar(q);
  const d = validar(importarEmpleadosSchema, i);
  const res: ResultadoImportacion = { nuevos: 0, actualizados: 0, omitidos: [] };
  const cambiados: number[] = [];
  await tx(async (c) => {
    const lote = (await uno<{ id: number }>(`INSERT INTO nomina.importaciones (archivo, creado_por) VALUES (:a, :uid) RETURNING id::int`,
      { a: d.archivo || null, uid: q.uid }, c))!;
    const cache = new Map<string, number>(), vistos = new Set<string>();
    for (const f of d.filas) {
      const motivo = revisar(f);
      const doc = f.documento.replace(/\s+/g, '').toUpperCase();
      if (motivo || vistos.has(doc)) { res.omitidos.push({ fila: f.fila, motivo: motivo ?? 'Documento repetido en el archivo.' }); continue; }
      vistos.add(doc);
      const r = {
        doc, nom: f.nombres, ape: f.apellidos, sexo: sexoDe(f.sexo), nac: f.nacimiento ? fechaDe(f.nacimiento) : null,
        tel: f.telefono || null, cor: f.correo || null, tipo: tipoDe(f.tipo)!, ing: fechaDe(f.ingreso)!,
        dep: f.departamento ? await idPorNombre('nomina.departamentos', f.departamento, cache, c) : null,
        car: f.cargo ? await idPorNombre('nomina.cargos', f.cargo, cache, c) : null, lote: lote.id, uid: q.uid,
      };
      const ya = await uno<{ id: number }>(`SELECT id::int FROM nomina.empleados WHERE documento = :doc AND deleted_at IS NULL`, r, c);
      let id: number;
      if (ya) {
        id = ya.id;
        await ej(`UPDATE nomina.empleados SET nombres = :nom, apellidos = :ape, sexo = coalesce(:sexo, sexo), nacimiento = coalesce(:nac, nacimiento),
            telefono = coalesce(:tel, telefono), correo = coalesce(:cor, correo), tipo = :tipo, departamento_id = coalesce(:dep, departamento_id),
            cargo_id = coalesce(:car, cargo_id), actualizado_en = now() WHERE id = :id`, { ...r, id }, c);
        res.actualizados++; cambiados.push(id);
      } else {
        id = (await uno<{ id: number }>(`INSERT INTO nomina.empleados (codigo, nombres, apellidos, documento, sexo, nacimiento, telefono, correo,
            tipo, departamento_id, cargo_id, ingreso, importacion_id, creado_por)
          VALUES ('E-' || lpad((SELECT coalesce(max(id), 0) + 1 FROM nomina.empleados)::text, 4, '0'), :nom, :ape, :doc, :sexo, :nac, :tel, :cor,
            :tipo, :dep, :car, :ing, :lote, :uid) RETURNING id::int`, r, c))!.id;
        res.nuevos++;
      }
      const m = montoDe(f.salario);
      if (m !== null) await ej(`INSERT INTO nomina.salarios (empleado_id, monto, vigente_desde, motivo, creado_por)
        SELECT :id, :m, e.ingreso, 'Importado desde Excel', :uid FROM nomina.empleados e
        WHERE e.id = :id AND NOT EXISTS (SELECT 1 FROM nomina.salarios s WHERE s.empleado_id = :id AND s.deleted_at IS NULL)`, { id, m, uid: q.uid }, c);
    }
    await ej(`UPDATE nomina.importaciones SET nuevos = :n, actualizados = :a, omitidos = :o WHERE id = :id`,
      { n: res.nuevos, a: res.actualizados, o: res.omitidos.length, id: lote.id }, c);
  });
  await registrarLog(q.uid, 'importar', 'nomina', `Empleados importados de «${d.archivo}»: ${res.nuevos} nuevos, ${res.actualizados} actualizados, ${res.omitidos.length} omitidos`, p,
    { nuevos: { actualizados: cambiados } });
  const mensaje = `${res.nuevos} nuevo(s), ${res.actualizados} actualizado(s)${res.omitidos.length ? `, ${res.omitidos.length} omitido(s)` : ''}.`;
  return { ...res, mensaje };
}
