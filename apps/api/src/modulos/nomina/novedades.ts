import {
  novedadSchema, quincenaDe, revisarDescuento, type BaseLegal, type ListaNovedades, type NovedadFila,
} from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel, tx, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { candadoQuincenas } from './quincenas-escribir';
import { registrarLog } from '../perfil/registro';
import { exigir, exigirEditar, hoyRD, idDe, validar, type Quien } from './comun';
import { SALARIO_HOY } from './empleados-leer';

/**
 * Novedades de la quincena (nom-2, §3.2): persona + concepto + quincena + monto. Registrar: puede_calcular_nomina.
 * Aprobar o rechazar: puede_aprobar_nomina y nunca quien la registró (plan-nomina §8-9). Solo los descuentos del art. 201
 * (D5), con sus topes. Una novedad ya revisada no se edita: se rechaza o se anula y se registra otra.
 */
const POR_PAGINA = 25;
const M = 'nomina';
const QUIEN = (col: string) => `(SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = ${col})`;
const dinero = (n: number) => `RD$ ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export async function listarNovedades(q: Quien, s: URLSearchParams): Promise<ListaNovedades> {
  const quin = /^\d{4}-\d{2}-(01|16)$/.test(s.get('quincena') ?? '') ? s.get('quincena')! : '';
  const estado = s.get('estado') ?? '', con = Number(s.get('concepto')) || 0, emp = Number(s.get('empleado')) || 0;
  const pag = Math.max(1, Number(s.get('p')) || 1);
  const w = ['n.deleted_at IS NULL'];
  if (['pendiente', 'aprobada', 'rechazada'].includes(estado)) w.push('n.estado = :estado');
  if (con) w.push('n.concepto_id = :con');
  if (emp) w.push('n.empleado_id = :emp');
  if (quin) w.push(`((n.repeticion = 'unica' AND n.desde = :quin::date) OR (n.repeticion = 'fija' AND n.desde <= :quin::date AND (n.hasta IS NULL OR n.hasta >= :quin::date)))`);
  const r = { estado, con, emp, quin, uid: q.uid, lim: POR_PAGINA, off: (pag - 1) * POR_PAGINA };
  const [filas, t] = await Promise.all([
    sel<NovedadFila & { monto: string; cantidad: string | null; tarifa: string | null }>(`SELECT n.id::int, n.empleado_id::int,
        e.nombres || ' ' || e.apellidos AS empleado, e.codigo, n.concepto_id::int, c.nombre AS concepto, c.tipo, n.repeticion,
        to_char(n.desde, 'YYYY-MM-DD') AS desde, to_char(n.hasta, 'YYYY-MM-DD') AS hasta, n.cantidad::text, n.tarifa::text,
        n.monto::text, n.motivo, n.estado, n.nota_estado, ${QUIEN('n.registrado_por')} AS registrado_por,
        to_char(n.registrado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD') AS registrado_en,
        ${QUIEN('n.revisado_por')} AS revisado_por, n.registrado_por = :uid AS propia, coalesce(e.usuario_id = :uid, false) AS suya, n.documento_id::int
      FROM nomina.novedades n JOIN nomina.empleados e ON e.id = n.empleado_id JOIN nomina.conceptos c ON c.id = n.concepto_id
      WHERE ${w.join(' AND ')} ORDER BY n.estado = 'pendiente' DESC, n.desde DESC, n.id DESC LIMIT :lim OFFSET :off`, r),
    uno<{ n: number }>(`SELECT count(*)::int AS n FROM nomina.novedades n WHERE ${w.join(' AND ')}`, r),
  ]);
  return {
    filas: filas.map((f) => ({ ...f, monto: Number(f.monto), cantidad: f.cantidad === null ? null : Number(f.cantidad), tarifa: f.tarifa === null ? null : Number(f.tarifa) })),
    total: t?.n ?? 0, porPagina: POR_PAGINA,
  };
}

export async function guardarNovedad(q: Quien, i: unknown, p: Peticion) {
  exigirEditar(q);
  const d = validar(novedadSchema, i);
  const e = await uno<{ nombre: string; estado: string; usuario: number | null; salario: string | null }>(`SELECT e.nombres || ' ' || e.apellidos AS nombre, e.estado, e.usuario_id::int AS usuario,
      ${SALARIO_HOY}::text AS salario FROM nomina.empleados e WHERE e.id = :id AND e.deleted_at IS NULL`, { id: d.empleado_id, hoy: hoyRD() });
  if (!e) throw new HttpError(404, 'Empleado no encontrado.', 'empleado_id');
  if (e.usuario === q.uid) throw new HttpError(403, 'No registras novedades a tu nombre: las registra otra persona (control interno).', 'propia');
  if (e.estado !== 'activo') throw new HttpError(400, 'Ese empleado está de baja: no lleva novedades nuevas.', 'empleado_id');
  const c = await uno<{ nombre: string; tipo: string; forma: string; base_legal: BaseLegal | null; manual: boolean; activo: boolean }>(
    `SELECT nombre, tipo, forma, base_legal, manual, activo FROM nomina.conceptos WHERE id = :id AND deleted_at IS NULL`, { id: d.concepto_id });
  if (!c || !c.activo) throw new HttpError(400, 'Ese concepto no existe o está desactivado.', 'concepto_id');
  if (!c.manual) throw new HttpError(400, `«${c.nombre}» lo calcula la nómina: no se registra como novedad.`, 'concepto_id');
  // Cantidad × tarifa: el monto sale de ahí y no de lo que mande la pantalla
  const monto = c.forma === 'cantidad' && d.cantidad && d.tarifa ? Math.round(d.cantidad * d.tarifa * 100) / 100 : d.monto;
  if (c.forma === 'cantidad' && !(d.cantidad && d.tarifa)) throw new HttpError(400, 'Escribe la cantidad y la tarifa.', 'cantidad');
  if (c.tipo === 'descuento') {
    const aviso = revisarDescuento({ base: c.base_legal, monto, repeticion: d.repeticion, salarioMensual: Number(e.salario) || 0,
      autorizacion: d.autorizacion, ordenMenores: d.orden_menores });
    if (aviso) throw new HttpError(400, aviso, 'monto');
  }
  const antes = d.id ? (await uno<{ de: string }>(`SELECT to_char(desde, 'YYYY-MM-DD') AS de FROM nomina.novedades WHERE id = :id`, { id: d.id }))?.de : null;
  if (d.desde < quincenaDe(hoyRD()) && d.desde !== antes) throw new HttpError(400, 'Esa quincena ya pasó: elige la actual o una siguiente.', 'desde');
  if (d.documento_id && !(await uno(`SELECT 1 FROM nomina.documentos WHERE id = :doc AND empleado_id = :e AND deleted_at IS NULL`, { doc: d.documento_id, e: d.empleado_id })))
    throw new HttpError(400, 'Ese documento no es de este empleado.', 'documento_id');
  const v = {
    id: d.id ?? 0, e: d.empleado_id, c: d.concepto_id, r: d.repeticion, de: d.desde, ha: d.repeticion === 'fija' ? d.hasta : null,
    ca: c.forma === 'cantidad' ? d.cantidad : null, ta: c.forma === 'cantidad' ? d.tarifa : null, m: monto, mo: d.motivo,
    au: d.autorizacion, om: d.orden_menores, doc: d.documento_id, u: q.uid,
  };
  if (d.id) {
    const ok = await ej(`UPDATE nomina.novedades SET empleado_id = :e, concepto_id = :c, repeticion = :r, desde = :de, hasta = :ha, cantidad = :ca,
        tarifa = :ta, monto = :m, motivo = :mo, autorizacion = :au, orden_menores = :om, documento_id = :doc,
        registrado_por = :u, registrado_en = now()
      WHERE id = :id AND estado = 'pendiente' AND deleted_at IS NULL`, v);
    if (!ok) throw new HttpError(409, 'Esa novedad ya fue revisada: no se puede cambiar.', 'estado');
  } else {
    await ej(`INSERT INTO nomina.novedades (empleado_id, concepto_id, repeticion, desde, hasta, cantidad, tarifa, monto, motivo, autorizacion,
        orden_menores, documento_id, registrado_por) VALUES (:e, :c, :r, :de, :ha, :ca, :ta, :m, :mo, :au, :om, :doc, :u)`, v);
  }
  await registrarLog(q.uid, 'novedad', M, `Novedad «${c.nombre}» de ${dinero(monto)} para ${e.nombre} ${d.id ? 'cambiada' : 'registrada'}`, p, { referencia: d.empleado_id });
  return { mensaje: d.id ? 'Novedad guardada.' : 'Novedad registrada. Queda por aprobar.' };
}

// Propia = la registró quien revisa o es a su nombre (control interno: nadie revisa lo suyo)
const PROPIA = `coalesce(registrado_por = :u, false) OR empleado_id IN (SELECT id FROM nomina.empleados WHERE usuario_id = :u)`;

/** Aprueba o rechaza varias a la vez. Las propias se saltan y se avisa cuántas. */
export async function revisarNovedades(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigir(q, 'puede_aprobar_nomina', 'Solo quien aprueba la nómina puede aprobar o rechazar novedades.');
  const ids = Array.isArray(i.ids) ? [...new Set(i.ids.map((x) => Number(x)).filter((x) => Number.isInteger(x) && x > 0))].slice(0, 200) : [];
  const aprobar = i.decision === 'aprobar';
  const nota = String(i.nota ?? '').trim().slice(0, 300) || null;
  if (!ids.length) throw new HttpError(400, 'Elige al menos una novedad.', 'ids');
  if (!aprobar && !nota) throw new HttpError(400, 'Escribe por qué se rechaza.', 'nota');
  const r = await tx(async (c) => {
    const propias = await uno<{ n: number }>(`SELECT count(*)::int AS n FROM nomina.novedades WHERE id = ANY(:ids::bigint[]) AND (${PROPIA})
      AND estado = 'pendiente' AND deleted_at IS NULL`, { ids, u: q.uid }, c);
    // nom-3: una única de una quincena ya aprobada (o anterior a la última aprobada) nunca se aplicaría
    if (aprobar) {
      await candadoQuincenas(c);
      if (await uno(`SELECT 1 FROM nomina.novedades n WHERE n.id = ANY(:ids::bigint[]) AND n.repeticion = 'unica' AND n.estado = 'pendiente'
        AND n.deleted_at IS NULL AND n.desde <= (SELECT max(quincena) FROM nomina.periodos WHERE tipo = 'quincena' AND estado <> 'calculada')`, { ids }, c))
        throw new HttpError(409, 'Una de las novedades es de una quincena ya aprobada: recházala y regístrala en la siguiente.', 'quincena');
    }
    const n = await ej(`UPDATE nomina.novedades SET estado = :est, nota_estado = :nota, revisado_por = :u, revisado_en = now()
      WHERE id = ANY(:ids::bigint[]) AND estado = 'pendiente' AND deleted_at IS NULL AND NOT (${PROPIA})`,
    { ids, u: q.uid, est: aprobar ? 'aprobada' : 'rechazada', nota }, c);
    return { n, propias: propias?.n ?? 0 };
  });
  if (!r.n && r.propias) throw new HttpError(403, 'No puedes aprobar ni rechazar las novedades que registraste tú o que son a tu nombre: tiene que hacerlo otra persona.', 'propia');
  await registrarLog(q.uid, aprobar ? 'aprobar_novedades' : 'rechazar_novedades', M, `${r.n} novedad(es) ${aprobar ? 'aprobada(s)' : `rechazada(s): ${nota}`}`, p);
  const salto = r.propias ? ` ${r.propias} tuya(s) se saltó: la revisa otra persona.` : '';
  return { mensaje: `${r.n} novedad(es) ${aprobar ? 'aprobada(s)' : 'rechazada(s)'}.${salto}` };
}

/** Quita una novedad pendiente (quien prepara la nómina). La aprobada no se borra: se rechaza con su motivo. */
export async function quitarNovedad(q: Quien, i: Record<string, unknown>, p: Peticion) {
  exigirEditar(q);
  const id = idDe(i.id);
  // nom-9 (Carlos 15-dic-2026): nadie quita una novedad a su nombre (por ejemplo, su propio descuento)
  const suya = await uno<{ ok: boolean }>(`SELECT true AS ok FROM nomina.novedades n JOIN nomina.empleados e ON e.id = n.empleado_id
    WHERE n.id = :id AND e.usuario_id = :u`, { id, u: q.uid });
  if (suya) throw new HttpError(403, 'Esta novedad es a tu nombre: la quita otra persona.', 'propia');
  const ok = await ej(`UPDATE nomina.novedades SET deleted_at = now(), deleted_by = :u WHERE id = :id AND estado = 'pendiente' AND deleted_at IS NULL`, { id, u: q.uid });
  if (!ok) throw new HttpError(409, 'Solo se quita una novedad que está por aprobar.', 'estado');
  await registrarLog(q.uid, 'quitar_novedad', M, `Novedad #${id} quitada`, p, { referencia: id });
  return { mensaje: 'Novedad quitada.' };
}
