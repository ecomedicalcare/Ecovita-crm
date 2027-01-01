import { sinFormula, type ActividadPerfil, type HistorialPerfil, type RegistroActividad } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import { registrarLog } from './registro';
import type { Peticion } from '../acceso/registro';

/**
 * Actividad de perfil.php: «Rendimiento» (30 días: serie diaria, días activos, racha, comparación con los 30 anteriores,
 * módulos, horas, producción clínica) + historial (últimos 200, filtros por módulo y fechas) y
 * su exportación a CSV y a Excel (tabla HTML con formato que Excel abre como hoja). Fechas en hora de Santo Domingo.
 */
/** Auditoría etapa 1 #9: los errores de la base suben (500 registrado), no se muestran como «no hay nada». */
const q = <T extends object>(sql: string, r: Record<string, unknown>) => sel<T & Record<string, unknown>>(sql, r) as Promise<T[]>;
const diaRd = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santo_Domingo' }).format(d);
const haceDias = (n: number) => diaRd(new Date(Date.now() - n * 86400_000));

const n1 = async (sql: string, r: Record<string, unknown>) => Number((await q<{ n: number }>(sql, r))[0]?.n ?? 0);

export async function actividad(uid: number): Promise<ActividadPerfil> {
  const ini30 = haceDias(29);
  const ini60 = haceDias(59);
  const porDia = new Map(
    (await q<{ d: string; n: number }>(
      "SELECT to_char(creado_en, 'YYYY-MM-DD') AS d, count(*) AS n FROM sistema.auditoria WHERE usuario_id = :uid AND deleted_at IS NULL AND creado_en >= :ini::date GROUP BY 1",
      { uid, ini: ini30 },
    )).map((r) => [r.d, Number(r.n)]),
  );
  const serie = Array.from({ length: 30 }, (_, i) => {
    const d = haceDias(29 - i);
    return { d, n: porDia.get(d) ?? 0 };
  });
  const acciones = serie.reduce((t, x) => t + x.n, 0);
  const diasActivos = serie.filter((x) => x.n > 0).length;
  const hoy = porDia.get(haceDias(0)) ?? 0;
  // Racha: días seguidos con actividad hasta hoy (si hoy aún no hay, cuenta desde ayer)
  let racha = 0;
  for (let i = hoy ? 0 : 1; i < 30; i++) {
    if ((porDia.get(haceDias(i)) ?? 0) > 0) racha++;
    else break;
  }
  const horas = Array<number>(24).fill(0);
  for (const r of await q<{ h: number; n: number }>('SELECT extract(hour FROM creado_en)::int AS h, count(*) AS n FROM sistema.auditoria WHERE usuario_id = :uid AND deleted_at IS NULL AND creado_en >= :ini::date GROUP BY 1', { uid, ini: ini30 })) {
    horas[Number(r.h)] = Number(r.n);
  }
  const maxHora = Math.max(...horas);
  const ultima = (await q<{ f: Date | null }>('SELECT max(creado_en) AS f FROM sistema.auditoria WHERE usuario_id = :uid AND deleted_at IS NULL', { uid }))[0]?.f ?? null;
  const r: ActividadPerfil = {
    serie, acciones, diasActivos, racha, hoy, horas,
    prev: await n1('SELECT count(*) AS n FROM sistema.auditoria WHERE usuario_id = :uid AND deleted_at IS NULL AND creado_en >= :a::date AND creado_en < :b::date', { uid, a: ini60, b: ini30 }),
    prom: diasActivos ? Math.round((acciones / diasActivos) * 10) / 10 : 0,
    ultima: ultima ? new Date(ultima).toISOString() : null,
    modulos: (await q<{ m: string; n: number }>(
      "SELECT coalesce(nullif(modulo,''),'sistema') AS m, count(*) AS n FROM sistema.auditoria WHERE usuario_id = :uid AND deleted_at IS NULL AND creado_en >= :ini::date GROUP BY 1 ORDER BY n DESC LIMIT 6",
      { uid, ini: ini30 },
    )).map((x) => ({ m: x.m, n: Number(x.n) })),
    horaPico: maxHora > 0 ? horas.indexOf(maxHora) : null,
    certs: null, certs30: null, notas: null, notas30: null, citas30: null,
  };
  // Producción clínica: certificados firmados por SU perfil de médico (clinico.medicos.usuario_id = usuario) y notas de
  // evolución hechas por él (medico_usuario_id) o firmadas por su perfil de médico (medico_firma_id). Las citas no
  // guardan quién las creó, así que no se cuentan.
  const medico = Number((await q<{ id: number }>('SELECT id FROM clinico.medicos WHERE usuario_id = :uid AND deleted_at IS NULL ORDER BY activo DESC, id LIMIT 1', { uid }))[0]?.id) || 0;
  if (medico) {
    r.certs = await n1('SELECT count(*) AS n FROM documentos.certificados WHERE medico_ref_id = :m AND deleted_at IS NULL', { m: medico });
    r.certs30 = await n1('SELECT count(*) AS n FROM documentos.certificados WHERE medico_ref_id = :m AND deleted_at IS NULL AND creado_en >= :ini::date', { m: medico, ini: ini30 });
  }
  const notas = 'deleted_at IS NULL AND (medico_usuario_id = :uid OR medico_firma_id = :m)';
  r.notas = await n1(`SELECT count(*) AS n FROM clinico.notas_evolucion WHERE ${notas}`, { uid, m: medico });
  r.notas30 = await n1(`SELECT count(*) AS n FROM clinico.notas_evolucion WHERE ${notas} AND creado_en >= :ini::date`, { uid, m: medico, ini: ini30 });
  return r;
}

export interface FiltrosHistorial {
  modulo?: string;
  desde?: string;
  hasta?: string;
}
const fechaValida = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

export async function historial(uid: number, f: FiltrosHistorial): Promise<HistorialPerfil> {
  let where = 'WHERE usuario_id = :uid AND deleted_at IS NULL';
  if (f.modulo) where += ' AND modulo = :modulo';
  if (fechaValida(f.desde)) where += ' AND creado_en::date >= :desde::date';
  if (fechaValida(f.hasta)) where += ' AND creado_en::date <= :hasta::date';
  const filas = await q<{ id: number; fecha_registro: Date; modulo: string | null; accion: string | null; descripcion: string | null; ip_address: string | null }>(
    `SELECT id, creado_en AS fecha_registro, modulo, accion, descripcion, ip AS ip_address FROM sistema.auditoria ${where} ORDER BY creado_en DESC LIMIT 200`,
    { uid, modulo: f.modulo ?? '', desde: f.desde ?? '', hasta: f.hasta ?? '' },
  );
  const modulos = (await q<{ modulo: string }>('SELECT DISTINCT modulo FROM sistema.auditoria WHERE usuario_id = :uid AND deleted_at IS NULL ORDER BY modulo', { uid })).map((m) => m.modulo).filter(Boolean);
  return {
    registros: filas.map((x) => ({ id: x.id, fecha: new Date(x.fecha_registro).toISOString(), modulo: x.modulo ?? '', accion: x.accion ?? '', descripcion: x.descripcion ?? '', ip: x.ip_address ?? '' })),
    modulos,
  };
}

const fechaHoraRd = (iso: string) => {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Santo_Domingo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
      .formatToParts(new Date(iso))
      .map((x) => [x.type, x.value]),
  );
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}:${p.second}`;
};
const celdaCsv = (v: string) => { const t = sinFormula(v); return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
const html = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Archivo de exportación (mismo contenido y formato que el CRM). */
export function exportar(registros: RegistroActividad[], formato: 'csv' | 'xls'): string {
  const filas = registros.map((r) => [fechaHoraRd(r.fecha), r.modulo, r.accion, r.descripcion, r.ip]);
  if (formato === 'csv') return '﻿' + [['Fecha', 'Módulo', 'Acción', 'Descripción', 'IP'], ...filas].map((f) => f.map(celdaCsv).join(',')).join('\r\n') + '\r\n';
  return (
    '﻿<table border="1" cellpadding="4" cellspacing="0" style="border-collapse:collapse;font-family:Calibri,Arial,sans-serif;">' +
    '<tr style="background:#0e7490;color:#fff;font-weight:bold;"><td>Fecha</td><td>Módulo</td><td>Acción</td><td>Descripción</td><td>IP</td></tr>' +
    filas.map((f, i) => `<tr style="background:${i % 2 === 0 ? '#f8fafc' : '#ffffff'};">${f.map((c) => `<td>${html(sinFormula(c))}</td>`).join('')}</tr>`).join('') +
    '</table>'
  );
}

export async function logExportar(actor: number, uid: number, formato: 'csv' | 'xls', p: Peticion) {
  await registrarLog(actor, 'exportar', 'sistema', `Exportó historial de actividad a ${formato === 'csv' ? 'CSV' : 'Excel'} (usuario #${uid})`, p);
}
