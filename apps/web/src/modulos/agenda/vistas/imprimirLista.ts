import type { CitaAgenda } from '@ecovita/shared';
import { imprimirDoc } from '../imprimir';
import { diaLargo, dinero, estudiosTxt, h12, nombreEstado, porDia, vis } from '../util';
import { totalesLista } from './listaFiltro';

/**
 * Imprimir la vista Lista tal como está filtrada (pedido de Carlos): carta, agrupada por día, con hora, paciente,
 * estudios, médico, estado, monto, si está cobrada y con qué método; arriba el rango, los filtros aplicados y los totales.
 * Las canceladas y las que no se presentaron salen tachadas (como en Word), para que se vean pero no se confundan.
 */
const e = (s: unknown) => String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[c]!);

export function imprimirLista(citas: CitaAgenda[], titulo: string, filtros: string[], centro: string) {
  const t = totalesLista(citas);
  const dias = [...porDia(citas)].map(([d, ls]) => `<tr class="d"><td colspan="6">${e(diaLargo(d))} · ${ls.length} cita${ls.length === 1 ? '' : 's'}</td></tr>
${ls.map((c) => `<tr${['cancelada', 'no_show'].includes(vis(c)) ? ' class="x"' : ''}><td>${c.hora ? e(h12(c.hora)) : 'Sin hora'}</td><td><b>${e(c.nombre)}</b></td><td>${e(estudiosTxt(c))}</td><td>${e(c.medico_nombre ?? '')}</td>
<td>${e(nombreEstado(c))}</td><td class="n">${e(dinero(c.costo_final))}${c.pagado ? '<br><small>Cobrada</small>' : ''}${c.metodo_pago_nombre ? `<br><small>${e([c.metodo_pago_nombre, c.cuenta_destino_nombre].filter(Boolean).join(' · '))}</small>` : ''}</td></tr>`).join('')}`).join('');
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${e(titulo)}</title><style>
@page{size:letter;margin:12mm}*{box-sizing:border-box}body{font:11px/1.4 system-ui,Arial,sans-serif;color:#0f172a;margin:0}
h1{font-size:16px;margin:0}.s{color:#475569;font-size:10.5px;margin:2px 0 8px}.tot{display:flex;gap:18px;margin:6px 0 10px;font-size:11px}
.tot b{font-size:13px}table{width:100%;border-collapse:collapse}th{text-align:left;font-size:9.5px;text-transform:uppercase;letter-spacing:.04em;color:#475569;border-bottom:1.5px solid #0f172a;padding:4px}
td{padding:4px;border-bottom:.5px solid #cbd5e1;vertical-align:top}tr.d td{background:#f1f5f9;font-weight:700;padding-top:6px}tr.x td{text-decoration:line-through;text-decoration-thickness:1px;color:#64748b}.n{text-align:right;white-space:nowrap}small{color:#475569}
</style></head><body><h1>${e(centro)} · Lista de citas</h1><div class="s">${e(titulo)}${filtros.length ? ` · ${e(filtros.join(' · '))}` : ''}</div>
<div class="tot"><span>Citas: <b>${citas.length}</b></span><span>Total general: <b>${e(dinero(t.general))}</b></span><span>Facturado (cobrado): <b>${e(dinero(t.cobrado))}</b></span></div>
<table><thead><tr><th>Hora</th><th>Paciente</th><th>Estudios</th><th>Médico</th><th>Estado</th><th class="n">Monto</th></tr></thead><tbody>${dias}</tbody></table></body></html>`;
  imprimirDoc(html);
}
