import type { AgendaDash, AlertaDash, EcfDash, ModuloDash } from '@ecovita/shared';
import { uno } from '@/lib/pg';

/**
 * Alertas del panel (dashboard-data.php › centro de atención), ordenadas por gravedad. Salen de los bloques que el usuario
 * ya puede ver, así no muestran nada de un módulo sin permiso. Las contables (asientos en borrador, alertas sin leer) solo
 * con Finanzas.
 */
const nf = (v: number) => v.toLocaleString('es-DO');
const kv = (m: ModuloDash | undefined, id: string) => m?.kpis.find((x) => x.id === id)?.v ?? 0;

export async function alertasDash(agenda: AgendaDash | null, modulos: ModuloDash[], finanzas: boolean): Promise<AlertaDash[]> {
  const a: AlertaDash[] = [];
  const mod = (id: string) => modulos.find((m) => m.id === id);
  const push = (nivel: AlertaDash['nivel'], icono: string, titulo: string, v: number | string, detalle: string, url: string) =>
    a.push({ nivel, icono, titulo, valor: typeof v === 'number' ? nf(v) : v, detalle, url });

  if (agenda) {
    const pend = agenda.hoy.desglose.pendiente ?? 0, total = agenda.citas.estados.total, inas = agenda.inasistencia.v;
    if (pend > 0) push('warning', 'calendar-clock', 'Citas de hoy sin confirmar', pend, 'Pendientes de confirmar en la agenda de hoy', '/agenda');
    if (total >= 10 && inas >= 25) push('danger', 'user-x', 'Inasistencia alta en el período', `${inas} %`, 'Canceladas y no asistió sobre el total de citas', '/agenda');
  }
  const ev = mod('evaluacion');
  if (kv(ev, 'sin_nota') > 0) push('warning', 'notebook', 'Evaluaciones finalizadas sin nota de evolución', kv(ev, 'sin_nota'), 'Completa la nota de evolución', '/evaluacion_medica');
  if (kv(ev, 'borradores') >= 5) push('info', 'file-text', 'Evaluaciones en borrador', kv(ev, 'borradores'), 'Pendientes de finalizar', '/evaluacion_medica');
  const doc = mod('documentos');
  if (kv(doc, 'pendientes') > 0) push('warning', 'hourglass', 'Documentos pendientes de firma', kv(doc, 'pendientes'), 'Consentimientos y documentos sin firmar', '/medico-legales');
  const it = mod('items');
  if (kv(it, 'stock') > 0) push('danger', 'package', 'Productos con existencia baja', kv(it, 'stock'), 'Por debajo del mínimo configurado', '/item');
  const ce = mod('certificados');
  if (kv(ce, 'por_vencer') > 0) push('warning', 'clock', 'Certificados por vencer (15 días)', kv(ce, 'por_vencer'), 'Renueva antes de que expiren', '/certificados');
  if (kv(ce, 'vencidos') > 0) push('danger', 'timer', 'Certificados vencidos', kv(ce, 'vencidos'), 'Siguen activos con fecha de vencimiento pasada', '/certificados');
  const px = mod('pacs');
  if (kv(px, 'urgentes') > 0) push('danger', 'siren', 'Estudios de PACS urgentes activos', kv(px, 'urgentes'), 'Requieren atención prioritaria', '/pacs');
  if (kv(px, 'sin_informe') > 0) push('warning', 'file-text', 'Estudios completados sin informe', kv(px, 'sin_informe'), 'Falta redactar y firmar el informe', '/pacs');
  if (kv(px, 'vencidos') > 0) push('info', 'timer', 'Informes de PACS con más de 6 meses', kv(px, 'vencidos'), 'Vigencia vencida', '/pacs');

  // Módulos de Ecognia (Carlos, 28-nov): cada aviso abre su módulo
  const inv = mod('inventario');
  if (kv(inv, 'agotados') > 0) push('danger', 'ban', 'Insumos agotados', kv(inv, 'agotados'), 'Sin existencia en el inventario médico', '/inventario');
  if (kv(inv, 'criticos') > 0) push('danger', 'package', 'Insumos bajo el mínimo', kv(inv, 'criticos'), 'Reponer antes de que falten para un estudio', '/inventario');
  if (kv(inv, 'vencidos') > 0) push('danger', 'timer', 'Insumos vencidos con existencia', kv(inv, 'vencidos'), 'Retíralos del inventario', '/inventario');
  if (kv(inv, 'por_vencer') > 0) push('warning', 'clock', 'Insumos por vencer', kv(inv, 'por_vencer'), 'Usa primero los que vencen antes', '/inventario');
  const ars = mod('ars');
  if (kv(ars, 't90') > 0) push('danger', 'shield-alert', 'ARS con más de 90 días sin pagar', `RD$ ${nf(kv(ars, 't90'))}`, 'Revisa la antigüedad por ARS', '/ars');
  if (kv(ars, 'pendientes') > 0) push('info', 'file-clock', 'Servicios de ARS por reclamar', kv(ars, 'pendientes'), 'Arma el lote del período', '/ars');
  const ve = mod('ventas');
  if (kv(ve, 'vencidas') > 0) push('warning', 'receipt', 'Facturas vencidas por cobrar', kv(ve, 'vencidas'), 'Clientes con el plazo de crédito vencido', '/ventas');
  const co = mod('compras');
  if (kv(co, 'vencidas') > 0) push('warning', 'shopping-cart', 'Facturas de proveedores vencidas', kv(co, 'vencidas'), 'Pagos a proveedores atrasados', '/compras');
  const hc = mod('historia');
  if (kv(hc, 'abiertas') > 0) push('warning', 'lock-open', 'Consultas sin cerrar', kv(hc, 'abiertas'), 'Consultas de días anteriores abiertas en Historia clínica', '/historia-clinica');
  const ta = mod('tareas');
  if (kv(ta, 'vencidas') > 0) push('warning', 'list-checks', 'Tareas vencidas', kv(ta, 'vencidas'), 'Tareas a tu cargo con la fecha pasada', '/tareas');

  if (finanzas) {
    const c = await uno<{ b: number; s: number }>(`SELECT
      (SELECT count(*)::int FROM contabilidad.asientos WHERE deleted_at IS NULL AND estado = 'borrador') AS b,
      (SELECT count(*)::int FROM contabilidad.alertas WHERE deleted_at IS NULL AND NOT coalesce(leida, false)) AS s`, {}).catch(() => null);
    if (c?.b) push('info', 'notebook', 'Asientos contables en borrador', c.b, 'Pendientes de confirmar en Contabilidad', '/contabilidad');
    if (c?.s) push('warning', 'triangle-alert', 'Alertas contables sin leer', c.s, 'Revísalas en Contabilidad', '/contabilidad');
  }
  const orden = { danger: 0, warning: 1, info: 2 };
  return a.sort((x, y) => orden[x.nivel] - orden[y.nivel]);
}

/** Avisos de facturación electrónica para «Lo urgente» (lo rechazado primero). */
export function alertasEcf(e: EcfDash | null): AlertaDash[] {
  if (!e) return [];
  const a: AlertaDash[] = [];
  if (e.rechazados_total) a.push({ nivel: 'danger', icono: 'file-x', titulo: 'e-CF rechazados por la DGII', valor: String(e.rechazados_total), detalle: 'Corrígelos y vuelve a emitirlos', url: '/ventas' });
  if (e.atrasados) a.push({ nivel: 'warning', icono: 'clock', titulo: 'e-CF sin respuesta de la DGII', valor: String(e.atrasados), detalle: 'En cola o esperando hace más de 24 horas', url: '/ventas' });
  if (e.sin_enviar) a.push({ nivel: 'warning', icono: 'send', titulo: 'Facturas con e-NCF sin enviar', valor: String(e.sin_enviar), detalle: 'Todavía no se generó su e-CF', url: '/ventas' });
  if (e.anecf) a.push({ nivel: 'info', icono: 'ban', titulo: 'Anulaciones de e-NCF (ANECF) por enviar', valor: String(e.anecf), detalle: 'Se reintentan solas', url: '/ventas' });
  return a;
}
