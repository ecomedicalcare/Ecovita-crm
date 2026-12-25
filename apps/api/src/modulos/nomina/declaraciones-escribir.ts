import { createHash } from 'node:crypto';
import {
  ANUALES, CAMPOS_DECL, CAMPOS_LOTE_DECL, NOMBRE_DECL, archivoPlantilla, declSchema, excluirNovedadSchema,
  presentarDeclSchema, valoresEmpleado, type FormatoDecl, type TipoDecl,
} from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, uno } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import {
  configDecl, excluidasMes, motivoMes, novedadesMes, planillaAnio, plantillaDe, quincenasMes, resumenAnio, resumenMes,
  totalesMes,
} from './declaraciones-datos';
import { exigir, hoyRD, validar, type Quien } from './comun';
import { datosIr17, exportarIr17 } from './declaraciones-ir17';

/**
 * Bajar, presentar y quitar novedades de las declaraciones (nom-7d). El archivo lleva salarios: solo lo baja quien
 * declara y, si la bitácora no lo puede anotar, no sale (SEG-7). Bajarlo deja la declaración «exportada» con la huella
 * del archivo; una ya presentada se puede volver a bajar, pero su monto no cambia.
 */
const ANUAL = (t: TipoDecl, periodo: string) => {
  if (ANUALES.includes(t) && !periodo.endsWith('-01-01'))
    throw new HttpError(400, 'Las declaraciones anuales van con el período del 1.º de enero.', 'periodo');
};

export async function anotar(t: TipoDecl, periodo: string, monto: number, empleados: number, huella: string | null, uid: number) {
  await ej(
    `INSERT INTO nomina.declaraciones (tipo, periodo, monto, empleados, huella, exportada_por, exportada_en)
    VALUES (:t, :p, :m, :n, :h, :u, now())
    ON CONFLICT (tipo, periodo) WHERE deleted_at IS NULL DO UPDATE SET exportada_por = :u, exportada_en = now(), huella = :h,
      monto = CASE WHEN nomina.declaraciones.estado = 'exportada' THEN :m ELSE nomina.declaraciones.monto END,
      empleados = CASE WHEN nomina.declaraciones.estado = 'exportada' THEN :n ELSE nomina.declaraciones.empleados END`,
    { t, p: periodo, m: monto, n: empleados, h: huella, u: uid },
  );
}

/** El archivo de la TSS o del SIRLA en el formato del centro (o el de fábrica). */
export async function exportarDecl(q: Quien, s: URLSearchParams, p: Peticion): Promise<Response | unknown> {
  exigir(q, 'puede_declarar_nomina', 'Solo quien declara la nómina puede bajar estos archivos.');
  const d = validar(declSchema, { tipo: s.get('tipo'), periodo: s.get('periodo') });
  ANUAL(d.tipo, d.periodo);
  if (d.tipo === 'ir3') throw new HttpError(400, 'El IR-3 no lleva archivo: la DGII toma el detalle del archivo de la TSS.', 'tipo');
  if (d.tipo === 'ir13') return exportarIr13(q, d.periodo, p);
  if (d.tipo === 'ir17') return exportarIr17(q, d.periodo, p);
  const cfg = await configDecl();
  const f = plantillaDe(cfg, d.tipo as FormatoDecl);
  const cat = CAMPOS_DECL[d.tipo as FormatoDecl];
  let emp;
  let monto = 0, ss = 0, isr = 0;
  if (d.tipo === 'tss_am') {
    const no = motivoMes(await quincenasMes(d.periodo));
    if (no) throw new HttpError(409, no, 'quincenas');
    emp = await resumenMes(d.periodo);
    const t = totalesMes(emp);
    monto = Math.round((t.tss + t.infotep) * 100) / 100;
    ss = emp.reduce((a, e) => a + (e.cotizable ?? 0), 0);
    isr = t.isr;
  } else if (d.tipo === 'dgt3') {
    emp = await planillaAnio(Number(d.periodo.slice(0, 4)));
  } else {
    const fuera = new Set((await excluidasMes(d.periodo)).map((x) => x.clave));
    emp = (await novedadesMes(d.periodo)).filter((n) => !fuera.has(n.clave)).map((n) => ({ ...n, novedad: { tipo: n.tipo, fecha: n.fecha } }));
  }
  if (!emp.length) throw new HttpError(409, d.tipo === 'dgt3' ? 'No había personal activo al cierre de ese año.' : 'No hay nada que declarar en este período.', 'vacio');
  const [rnc = '', empresa = ''] = await Promise.all([cfgTexto('clinic_rnc', ''), cfgTexto('clinic_name', '')]);
  const extra = (f.cabecera.length ? 1 : 0) + (f.pie.length ? 1 : 0) + (f.tipo === 'separado' && f.titulos ? 1 : 0);
  const texto = archivoPlantilla(f, cat, CAMPOS_LOTE_DECL, emp.map((e, i) => valoresEmpleado(e, f, i)), {
    rnc: rnc.replace(/\D/g, ''), empresa, periodo: d.periodo, fecha: hoyRD(), cantidad: emp.length, registros: emp.length + extra,
    total_ss: ss, total_isr: isr,
  });
  const huella = createHash('sha256').update(texto).digest('hex');
  await registrarLog(q.uid, 'exportar_declaracion', 'nomina', `Bajó ${NOMBRE_DECL[d.tipo]} de ${d.periodo.slice(0, 7)} (${emp.length} filas)`, p, { estricto: true });
  await anotar(d.tipo, d.periodo, monto, emp.length, huella, q.uid);
  // Las anuales (IR-13, DGT-3) llevan solo el año en el nombre del archivo (BTN-006)
  const nombre = `${d.tipo.replace('_', '-')}-${d.periodo.slice(0, ANUALES.includes(d.tipo) ? 4 : 7)}.${f.extension}`;
  return new Response(texto, {
    headers: {
      'Content-Type': `${f.extension === 'csv' ? 'text/csv' : 'text/plain'}; charset=utf-8`,
      'Cache-Control': 'no-store, private',
      'Content-Disposition': `attachment; filename="${nombre}"`,
    },
  });
}

/** IR-13: el detalle del año por empleado y mes; la pantalla lo arma en Excel y en PDF (D4). */
async function exportarIr13(q: Quien, periodo: string, p: Peticion) {
  const anio = Number(periodo.slice(0, 4));
  const filas = await resumenAnio(anio);
  if (!filas.length) throw new HttpError(409, 'No hay quincenas aprobadas en ese año.', 'vacio');
  const [rnc = '', empresa = ''] = await Promise.all([cfgTexto('clinic_rnc', ''), cfgTexto('clinic_name', '')]);
  await registrarLog(q.uid, 'exportar_declaracion', 'nomina', `Bajó el IR-13 de ${anio}`, p, { estricto: true });
  const isr = Math.round(filas.reduce((s, f) => s + f.isr, 0) * 100) / 100;
  await anotar('ir13', periodo, 0, new Set(filas.map((f) => f.documento)).size, null, q.uid);
  return { anio, rnc, empresa, filas, isr };
}

/** Marca presentada con el número que da el SUIR+, la DGII o el SIRLA. El IR-3 se presenta sin archivo. */
export async function presentarDecl(q: Quien, i: unknown, p: Peticion) {
  exigir(q, 'puede_declarar_nomina', 'Solo quien declara la nómina puede marcarla presentada.');
  const d = validar(presentarDeclSchema, i);
  ANUAL(d.tipo, d.periodo);
  if (d.fecha > hoyRD()) throw new HttpError(400, 'La fecha de presentación no puede ser futura.', 'fecha');
  if (d.tipo === 'ir3') {
    const no = motivoMes(await quincenasMes(d.periodo));
    if (no) throw new HttpError(409, no, 'quincenas');
    const emp = await resumenMes(d.periodo);
    await anotar('ir3', d.periodo, totalesMes(emp).isr, emp.length, null, q.uid);
  }
  if (d.tipo === 'ir17') {
    // Se presenta sin archivo, con lo retenido hasta hoy en el mes (hon-4a1)
    const r = await datosIr17(d.periodo);
    if (!r.filas.length) throw new HttpError(409, 'No hay retenciones de ISR pagadas en ese mes.', 'vacio');
    await anotar('ir17', d.periodo, r.total, r.filas.length, null, q.uid);
  }
  if (d.tipo === 'tss_am') {
    // FIN-1 (nom-9): si algo del mes cambió después de bajar el archivo, lo presentado no cuadraría con lo retenido
    const no = motivoMes(await quincenasMes(d.periodo));
    if (no) throw new HttpError(409, no, 'quincenas');
    const t = totalesMes(await resumenMes(d.periodo));
    const g = await uno<{ monto: number }>(`SELECT monto::float FROM nomina.declaraciones WHERE tipo = 'tss_am' AND periodo = :p AND deleted_at IS NULL`, { p: d.periodo });
    if (g && Math.abs(g.monto - Math.round((t.tss + t.infotep) * 100) / 100) > 0.005)
      throw new HttpError(409, 'Lo retenido del mes cambió desde que bajaste el archivo: bájalo de nuevo y súbelo al SUIR+.', 'cambio');
  }
  const r = await uno<{ id: number }>(
    `UPDATE nomina.declaraciones SET estado = 'presentada', confirmacion = :c, presentada_en = :f, presentada_por = :u
    WHERE tipo = :t AND periodo = :p AND deleted_at IS NULL AND estado = 'exportada' AND exportada_en IS NOT NULL RETURNING id::int`,
    { c: d.confirmacion, f: d.fecha, u: q.uid, t: d.tipo, p: d.periodo },
  );
  if (!r) throw new HttpError(409, 'Primero baja el archivo; una declaración ya presentada no se vuelve a marcar.', 'estado');
  await registrarLog(q.uid, 'presentar_declaracion', 'nomina', `${NOMBRE_DECL[d.tipo]} de ${d.periodo.slice(0, 7)} presentada (${d.confirmacion})`, p, { referencia: r.id });
  return { mensaje: 'Declaración marcada como presentada.' };
}

/** Quita (con motivo) o vuelve a incluir una novedad del archivo de la TSS del mes. */
export async function excluirNovedad(q: Quien, i: unknown, p: Peticion) {
  exigir(q, 'puede_declarar_nomina', 'Solo quien declara la nómina puede quitar novedades.');
  const d = validar(excluirNovedadSchema, i);
  const actual = (await excluidasMes(d.periodo)).filter((x) => x.clave !== d.clave);
  if (d.motivo) {
    if (d.motivo.length < 5) throw new HttpError(400, 'Explica en una frase por qué se quita.', 'motivo');
    actual.push({ clave: d.clave, motivo: d.motivo });
  }
  const r = await uno<{ estado: string }>(
    `INSERT INTO nomina.declaraciones (tipo, periodo, estado, excluidas) VALUES ('tss_nv', :p, 'exportada', :x::jsonb)
    ON CONFLICT (tipo, periodo) WHERE deleted_at IS NULL DO UPDATE SET excluidas = CASE WHEN nomina.declaraciones.estado = 'exportada'
      THEN :x::jsonb ELSE nomina.declaraciones.excluidas END RETURNING estado`,
    { p: d.periodo, x: JSON.stringify(actual) },
  );
  if (r?.estado !== 'exportada') throw new HttpError(409, 'Las novedades de ese mes ya se presentaron.', 'estado');
  await registrarLog(q.uid, 'novedad_tss', 'nomina', `${d.motivo ? 'Quitó' : 'Volvió a incluir'} la novedad ${d.clave} de ${d.periodo.slice(0, 7)}${d.motivo ? `: ${d.motivo}` : ''}`, p);
  return { mensaje: d.motivo ? 'Novedad quitada del archivo.' : 'Novedad incluida de nuevo.' };
}
