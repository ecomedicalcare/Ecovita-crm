import {
  ANUALES, CAMPOS_DECL, resumirIr17, CODIGOS_DECL, FABRICA_DECL, configDeclSchema, diasHasta, vencimiento, type DatosDeclaraciones,
  type EstadoDecl, type FilaDeclaracion, type TipoDecl,
} from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej, sel } from '@/lib/pg';
import { recargarConfig } from '../acceso/config';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import {
  CLAVE_DECL, configDecl, excluidasMes, motivoMes, novedadesMes, planillaAnio, quincenasMes, resumenMes, resumenAnio, totalesMes,
} from './declaraciones-datos';
import { exigir, hoyRD, puede, validar, type Quien } from './comun';
import { filasIr17 } from './declaraciones-ir17';

/**
 * Pestaña Declaraciones (nom-7d): las del mes elegido (TSS, novedades, IR-3, IR-17 de hon-4a1 y DGT-4) y las anuales del año anterior
 * (IR-13 y DGT-3), cada una con su vencimiento (D6), su estado y lo que se paga (D7). Se ve con puede_ver_nomina;
 * bajar, presentar y pagar piden sus permisos.
 */
type Guardada = {
  id: number; tipo: TipoDecl; periodo: string; estado: Exclude<EstadoDecl, 'pendiente'>; monto: number; empleados: number;
  confirmacion: string | null; presentada: string | null; pagado: string | null; bajada: boolean; propia: boolean;
};

export const mesDe = (s: string | null) => {
  const hoy = hoyRD();
  return /^\d{4}-(?:0[1-9]|1[0-2])$/.test(s ?? '') ? `${s}-01` : `${hoy.slice(0, 7)}-01`;
};
const mesAnterior = (m: string) => {
  const d = new Date(`${m}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - 1);
  return d.toISOString().slice(0, 10);
};

export async function verDeclaraciones(q: Quien, s: URLSearchParams): Promise<DatosDeclaraciones> {
  // Por defecto, el mes anterior: lo que se declara en el mes corriente
  const mes = s.get('mes') ? mesDe(s.get('mes')) : mesAnterior(mesDe(null));
  const anio = `${Number(mes.slice(0, 4)) - (mes.slice(5, 7) === '12' ? 0 : 1)}-01-01`;
  const cfg = await configDecl();
  const [qs, res, nov, exc, guardadas, anual, planilla, r17] = await Promise.all([
    quincenasMes(mes), resumenMes(mes), novedadesMes(mes), excluidasMes(mes),
    sel<Guardada>(
      `SELECT id::int, tipo, to_char(periodo, 'YYYY-MM-DD') AS periodo, estado, monto::float, empleados, confirmacion,
        presentada_en::text AS presentada, pagado_en::text AS pagado,
        exportada_en IS NOT NULL AS bajada, coalesce(presentada_por = :uid, false) AS propia FROM nomina.declaraciones
      WHERE deleted_at IS NULL AND (periodo = :mes OR (periodo = :anio AND tipo IN ('ir13', 'dgt3')))`,
      { mes, anio, uid: q.uid },
    ),
    resumenAnio(Number(anio.slice(0, 4))), planillaAnio(Number(anio.slice(0, 4))), filasIr17(mes),
  ]);
  const motivo = motivoMes(qs);
  const t = totalesMes(res);
  const excl = new Map(exc.map((x) => [x.clave, x]));
  const novedades = nov.map((n) => ({
    clave: n.clave, tipo: n.tipo, fecha: n.fecha, empleado: `${n.nombres} ${n.apellidos}`, documento: n.documento,
    salario: n.salario ?? 0, excluida: excl.has(n.clave) ? { motivo: excl.get(n.clave)!.motivo } : null,
  }));
  const vivas = novedades.filter((n) => !n.excluida).length;
  const vivo: Record<TipoDecl, { monto: number; empleados: number; motivo: string | null }> = {
    tss_am: { monto: Math.round((t.tss + t.infotep) * 100) / 100, empleados: res.length, motivo },
    tss_nv: { monto: 0, empleados: vivas, motivo: vivas ? null : 'No hay novedades este mes.' },
    ir3: { monto: t.isr, empleados: res.length, motivo },
    ir17: { monto: resumirIr17(r17).total, empleados: r17.length, motivo: r17.length ? null : 'No hay retenciones de ISR pagadas este mes.' },
    dgt4: { monto: 0, empleados: vivas, motivo: vivas ? null : 'No hay cambios en la planilla este mes.' },
    ir13: { monto: 0, empleados: new Set(anual.map((a) => a.documento)).size, motivo: anual.length ? null : 'No hay quincenas aprobadas ese año.' },
    dgt3: { monto: 0, empleados: planilla.length, motivo: planilla.length ? null : 'No había personal activo al cierre del año.' },
  };
  const filas: FilaDeclaracion[] = (['tss_am', 'tss_nv', 'ir3', 'ir17', 'dgt4', 'ir13', 'dgt3'] as TipoDecl[]).map((tipo) => {
    const periodo = ANUALES.includes(tipo) ? anio : mes;
    // Una fila sin archivo bajado (solo novedades quitadas) cuenta como pendiente
    const g0 = guardadas.find((x) => x.tipo === tipo && x.periodo === periodo);
    const g = g0 && (g0.bajada || g0.estado !== 'exportada') ? g0 : undefined;
    const v = vivo[tipo];
    return {
      id: g0?.id ?? null, tipo, periodo, vence: vencimiento(tipo, periodo, cfg.vencimientos), estado: g?.estado ?? 'pendiente',
      monto: g && g.estado !== 'exportada' ? g.monto : v.monto, empleados: g?.empleados || v.empleados,
      confirmacion: g?.confirmacion ?? null, presentadaEn: g?.presentada ?? null, pagadoEn: g?.pagado ?? null, propia: g?.propia ?? false,
      motivo: g ? null : v.motivo,
    };
  });
  const hoy = hoyRD();
  const abiertas = filas
    .filter((f) => f.estado === 'pendiente' || f.estado === 'exportada' || (f.estado === 'presentada' && f.monto > 0))
    .filter((f) => !f.motivo)
    .sort((a, b) => a.vence.localeCompare(b.vence));
  const p = abiertas[0];
  return {
    mes, filas, novedades,
    proxima: p ? { tipo: p.tipo, periodo: p.periodo, vence: p.vence, dias: diasHasta(hoy, p.vence) } : null,
    permisos: { declarar: puede(q, 'puede_declarar_nomina'), pagar: puede(q, 'puede_pagar_nomina') },
  };
}

export async function verConfigDecl(q: Quien) {
  return {
    config: await configDecl(), fabrica: FABRICA_DECL, campos: CAMPOS_DECL, codigos: CODIGOS_DECL,
    editar: puede(q, 'puede_declarar_nomina'),
  };
}

export async function guardarConfigDecl(q: Quien, i: unknown, p: Peticion) {
  exigir(q, 'puede_declarar_nomina', 'Solo quien declara la nómina cambia los formatos y los vencimientos.');
  const d = validar(configDeclSchema, i);
  const antes = await configDecl();
  for (const [t, f] of Object.entries(d.formatos)) {
    if (!f) continue;
    const cat = CAMPOS_DECL[t as keyof typeof CAMPOS_DECL];
    const malo = f.columnas.find((c) => c.campo !== 'texto' && !cat[c.campo]);
    if (malo) throw new HttpError(400, `El campo «${malo.campo}» no existe en ${f.nombre}.`, 'formatos');
  }
  await ej(
    `INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en, actualizado_por)
    VALUES (:c, :v, 'string', 'nomina', now(), :u) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now(), actualizado_por = :u`,
    { c: CLAVE_DECL, v: JSON.stringify(d), u: q.uid },
  );
  recargarConfig();
  await registrarLog(q.uid, 'declaraciones_config', 'nomina', 'Formatos y vencimientos de las declaraciones guardados', p, { antes, nuevos: d });
  return { mensaje: 'Formatos y vencimientos guardados.' };
}
