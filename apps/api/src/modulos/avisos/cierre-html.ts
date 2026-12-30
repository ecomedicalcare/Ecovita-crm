import type { Cierre, Cifra } from './cierre';

/** Correo del cierre del día y del resumen semanal (av-4). Sin dependencias del servidor, para probarlo solo. */
const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
const rd = (n: number) => `RD$ ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fechaLarga = (f: string) => new Date(`${f}T12:00:00`).toLocaleDateString('es-DO', { weekday: 'long', day: 'numeric', month: 'long' });

const tabla = (titulo: string, filas: [string, string][]) => filas.length ? `<h3 style="margin:16px 0 8px;font-size:15px;">${esc(titulo)}</h3>
  <table style="border-collapse:collapse;width:100%;max-width:560px;">${filas.map(([a, b]) => `<tr><td style="padding:4px 8px;border-bottom:1px solid #e2e8f0;">${esc(a)}</td>
  <td style="padding:4px 8px;border-bottom:1px solid #e2e8f0;text-align:right;">${esc(b)}</td></tr>`).join('')}</table>` : '';
const filasCifra = (xs: Cifra[]) => xs.map((x): [string, string] => [`${x.nombre} (${x.cantidad})`, rd(x.total)]);

export function htmlCierre(c: Cierre, clinica: string, extra: { titulo: string; cuerpo: string }[], appUrl = ''): string {
  const semana = c.desde !== c.hasta;
  const alertas = [
    ...c.turnos.filter((t) => t.estado === 'abierta').map((t) => `Turno ${t.numero} de ${t.usuario} sigue abierto`),
    ...c.turnos.filter((t) => t.diferencia != null && Math.abs(t.diferencia) >= 1).map((t) => `Turno ${t.numero} de ${t.usuario}: diferencia de ${rd(t.diferencia!)}`),
    ...(c.porCobrar.cantidad ? [`${c.porCobrar.cantidad} cita${c.porCobrar.cantidad === 1 ? '' : 's'} atendida${c.porCobrar.cantidad === 1 ? '' : 's'} sin cobrar (${rd(c.porCobrar.total)})`] : []),
    ...(c.ponche ?? []).filter((p) => p.salida === 'sin salida').map((p) => `${p.nombre} no marcó la salida`),
  ];
  return `<div style="font-family:Arial,sans-serif;color:#0f172a;">
  <p style="margin:0 0 4px;color:#64748b;">${esc(clinica)} · ${semana ? 'resumen de la semana' : 'cierre del día'}</p>
  <h2 style="margin:0 0 8px;">${semana ? `Del ${esc(fechaLarga(c.desde))} al ${esc(fechaLarga(c.hasta))}` : esc(fechaLarga(c.desde))}</h2>
  <p style="font-size:22px;margin:0 0 8px;"><b>${rd(c.total)}</b> en ${c.cobros} cobro${c.cobros === 1 ? '' : 's'}</p>
  ${c.cobros === 0 ? '<p>No hubo cobros. Este correo confirma que el cierre corrió bien.</p>' : ''}
  ${alertas.length ? `<div style="border-left:4px solid #dc2626;padding:8px 12px;background:#fef2f2;margin:8px 0;"><b>Para revisar</b><ul style="margin:4px 0;padding-left:18px;">${alertas.map((a) => `<li>${esc(a)}</li>`).join('')}</ul></div>` : ''}
  ${tabla('Por método de pago', filasCifra(c.metodos))}
  ${tabla('Seguros médicos (lo que se reclama a cada ARS)', filasCifra(c.seguros))}
  ${tabla('Correcciones', [[`Notas de crédito (${c.notas.cantidad})`, rd(c.notas.total)], [`Anulaciones (${c.anulaciones.cantidad})`, rd(c.anulaciones.total)],
    [`Descuentos (${c.descuentos.cantidad})`, rd(c.descuentos.total)]])}
  ${tabla('Descuentos por persona', filasCifra(c.descuentos.por))}
  ${tabla('Turnos de caja', c.turnos.map((t): [string, string] => [`${t.numero} · ${t.usuario}`, t.estado === 'abierta' ? 'abierto' : t.diferencia == null ? 'cerrado' : `diferencia ${rd(t.diferencia)}`]))}
  ${tabla('Citas agendadas por', c.origenes.map((o): [string, string] => [o.nombre, String(o.cantidad)]))}
  ${tabla('Ponche', (c.ponche ?? []).map((p): [string, string] => [p.nombre, `${p.entrada} – ${p.salida}`]))}
  ${extra.length ? `<h3 style="margin:16px 0 8px;font-size:15px;">Otros avisos del día</h3><ul style="padding-left:18px;">${extra.map((x) => `<li><b>${esc(x.titulo)}</b> · ${esc(x.cuerpo)}</li>`).join('')}</ul>` : ''}
  ${appUrl ? `<p><a href="${esc(`${appUrl}/en-vivo`)}">Ver en Ecognia</a></p>` : ''}
  <p style="color:#64748b;font-size:12px;">Lo recibes porque tienes «Caja y cierre del día» en Perfil › Avisos. El cierre informa: los turnos se cierran contando la caja.</p></div>`;
}

export const resumenCorto = (c: Cierre) => `${rd(c.total)} en ${c.cobros} cobros${c.notas.cantidad ? ` · ${c.notas.cantidad} notas de crédito` : ''}${c.anulaciones.cantidad ? ` · ${c.anulaciones.cantidad} anulaciones` : ''}${c.turnos.some((t) => t.estado === 'abierta') ? ' · hay turnos abiertos' : ''}`;

