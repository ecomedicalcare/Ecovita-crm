import { QueryTypes } from 'sequelize';
import type { ActividadPerfil, HistorialPerfil, RegistroActividad } from '@ecovita/shared';
import { sequelize } from '@/lib/db';
import type { Peticion } from '../acceso/registro';

/**
 * Actividad de perfil.php: «Rendimiento» (30 días: serie diaria, días activos, racha, comparación con los 30 anteriores,
 * módulos, horas, producción clínica si existen las columnas) + historial (últimos 200, filtros por módulo y fechas) y
 * su exportación a CSV y a Excel (tabla HTML con formato que Excel abre como hoja). Fechas en hora de Santo Domingo.
 */
const q = async <T extends object>(sql: string, r: Record<string, unknown>): Promise<T[]> => {
  try {
    return await sequelize().query<T>(sql, { type: QueryTypes.SELECT, replacements: r });
  } catch {
    return [];
  }
};
const diaRd = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santo_Domingo' }).format(d);
const haceDias = (n: number) => diaRd(new Date(Date.now() - n * 86400_000));

async function columnas(): Promise<Set<string>> {
  const f = await q<{ t: string; c: string }>(
    `SELECT LOWER(TABLE_NAME) AS t, LOWER(COLUMN_NAME) AS c FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('certificados_medicos','notas_evolucion','citas')`,
    {},
  );
  return new Set(f.map((x) => `${x.t}.${x.c}`));
}
const n1 = async (sql: string, r: Record<string, unknown>) => Number((await q<{ n: number }>(sql, r))[0]?.n ?? 0);

export async function actividad(uid: number): Promise<ActividadPerfil> {
  const ini30 = haceDias(29);
  const ini60 = haceDias(59);
  const porDia = new Map(
    (await q<{ d: string; n: number }>(
      "SELECT DATE_FORMAT(fecha_registro, '%Y-%m-%d') AS d, COUNT(*) AS n FROM activity_logs WHERE admin_user_id = :uid AND fecha_registro >= :ini GROUP BY 1",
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
  for (const r of await q<{ h: number; n: number }>('SELECT HOUR(fecha_registro) AS h, COUNT(*) AS n FROM activity_logs WHERE admin_user_id = :uid AND fecha_registro >= :ini GROUP BY 1', { uid, ini: ini30 })) {
    horas[Number(r.h)] = Number(r.n);
  }
  const maxHora = Math.max(...horas);
  const ultima = (await q<{ f: Date | null }>('SELECT MAX(fecha_registro) AS f FROM activity_logs WHERE admin_user_id = :uid', { uid }))[0]?.f ?? null;
  const cols = await columnas();
  const tiene = (t: string, c: string) => cols.has(`${t}.${c}`);
  const r: ActividadPerfil = {
    serie, acciones, diasActivos, racha, hoy, horas,
    prev: await n1('SELECT COUNT(*) AS n FROM activity_logs WHERE admin_user_id = :uid AND fecha_registro >= :a AND fecha_registro < :b', { uid, a: ini60, b: ini30 }),
    prom: diasActivos ? Math.round((acciones / diasActivos) * 10) / 10 : 0,
    ultima: ultima ? new Date(ultima).toISOString() : null,
    modulos: (await q<{ m: string; n: number }>(
      "SELECT COALESCE(NULLIF(modulo,''),'sistema') AS m, COUNT(*) AS n FROM activity_logs WHERE admin_user_id = :uid AND fecha_registro >= :ini GROUP BY 1 ORDER BY n DESC LIMIT 6",
      { uid, ini: ini30 },
    )).map((x) => ({ m: x.m, n: Number(x.n) })),
    horaPico: maxHora > 0 ? horas.indexOf(maxHora) : null,
    certs: null, certs30: null, notas: null, notas30: null, citas30: null,
  };
  // Producción clínica: certificados y notas firmados por SU perfil de médico (medicos.admin_user_id = usuario).
  // Corregido: antes se buscaban con el id del usuario como si fuera el del médico.
  const medico = Number((await q<{ id: number }>('SELECT id FROM medicos WHERE admin_user_id = :uid ORDER BY activo DESC, id LIMIT 1', { uid }))[0]?.id) || 0;
  const cc = tiene('certificados_medicos', 'medico_ref_id') ? 'medico_ref_id' : tiene('certificados_medicos', 'medico_id') ? 'medico_id' : null;
  if (medico && cc && tiene('certificados_medicos', 'created_at')) {
    r.certs = await n1(`SELECT COUNT(*) AS n FROM certificados_medicos WHERE ${cc} = :m`, { m: medico });
    r.certs30 = await n1(`SELECT COUNT(*) AS n FROM certificados_medicos WHERE ${cc} = :m AND created_at >= :ini`, { m: medico, ini: ini30 });
  }
  if (medico && tiene('notas_evolucion', 'medico_id') && tiene('notas_evolucion', 'created_at')) {
    const nd = tiene('notas_evolucion', 'deleted_at') ? ' AND deleted_at IS NULL' : '';
    r.notas = await n1(`SELECT COUNT(*) AS n FROM notas_evolucion WHERE medico_id = :m${nd}`, { m: medico });
    r.notas30 = await n1(`SELECT COUNT(*) AS n FROM notas_evolucion WHERE medico_id = :m AND created_at >= :ini${nd}`, { m: medico, ini: ini30 });
  }
  for (const cc of ['creado_por', 'created_by', 'usuario_id', 'admin_user_id', 'user_id']) {
    if (tiene('citas', cc) && tiene('citas', 'fecha_registro')) {
      r.citas30 = await n1(`SELECT COUNT(*) AS n FROM citas WHERE ${cc} = :uid AND fecha_registro >= :ini`, { uid, ini: ini30 });
      break;
    }
  }
  return r;
}

export interface FiltrosHistorial {
  modulo?: string;
  desde?: string;
  hasta?: string;
}
const fechaValida = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

export async function historial(uid: number, f: FiltrosHistorial): Promise<HistorialPerfil> {
  let where = 'WHERE admin_user_id = :uid';
  if (f.modulo) where += ' AND modulo = :modulo';
  if (fechaValida(f.desde)) where += ' AND DATE(fecha_registro) >= :desde';
  if (fechaValida(f.hasta)) where += ' AND DATE(fecha_registro) <= :hasta';
  const filas = await q<{ id: number; fecha_registro: Date; modulo: string | null; accion: string | null; descripcion: string | null; ip_address: string | null }>(
    `SELECT id, fecha_registro, modulo, accion, descripcion, ip_address FROM activity_logs ${where} ORDER BY fecha_registro DESC LIMIT 200`,
    { uid, modulo: f.modulo ?? '', desde: f.desde ?? '', hasta: f.hasta ?? '' },
  );
  const modulos = (await q<{ modulo: string }>('SELECT DISTINCT modulo FROM activity_logs WHERE admin_user_id = :uid ORDER BY modulo', { uid })).map((m) => m.modulo).filter(Boolean);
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
const celdaCsv = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const html = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Archivo de exportación (mismo contenido y formato que el CRM). */
export function exportar(registros: RegistroActividad[], formato: 'csv' | 'xls'): string {
  const filas = registros.map((r) => [fechaHoraRd(r.fecha), r.modulo, r.accion, r.descripcion, r.ip]);
  if (formato === 'csv') return '﻿' + [['Fecha', 'Módulo', 'Acción', 'Descripción', 'IP'], ...filas].map((f) => f.map(celdaCsv).join(',')).join('\r\n') + '\r\n';
  return (
    '﻿<table border="1" cellpadding="4" cellspacing="0" style="border-collapse:collapse;font-family:Calibri,Arial,sans-serif;">' +
    '<tr style="background:#0e7490;color:#fff;font-weight:bold;"><td>Fecha</td><td>Módulo</td><td>Acción</td><td>Descripción</td><td>IP</td></tr>' +
    filas.map((f, i) => `<tr style="background:${i % 2 === 0 ? '#f8fafc' : '#ffffff'};">${f.map((c) => `<td>${html(c)}</td>`).join('')}</tr>`).join('') +
    '</table>'
  );
}

export async function logExportar(actor: number, uid: number, formato: 'csv' | 'xls', p: Peticion) {
  try {
    await sequelize().query(
      "INSERT INTO activity_logs (admin_user_id, accion, modulo, descripcion, ip_address, user_agent) VALUES (:uid, 'exportar', 'sistema', :d, :ip, :ua)",
      { replacements: { uid: actor, d: `Exportó historial de actividad a ${formato === 'csv' ? 'CSV' : 'Excel'} (usuario #${uid})`, ip: p.ip, ua: p.ua.slice(0, 500) } },
    );
  } catch {
    /* sin registro */
  }
}
