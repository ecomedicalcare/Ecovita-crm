import type { AgendaDash, AlertaDash, ModuloDash } from '@ecovita/shared';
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
  if (kv(it, 'stock') > 0) push('danger', 'package', 'Productos con stock bajo', kv(it, 'stock'), 'Por debajo del mínimo configurado', '/item');
  const ce = mod('certificados');
  if (kv(ce, 'por_vencer') > 0) push('warning', 'clock', 'Certificados por vencer (15 días)', kv(ce, 'por_vencer'), 'Renueva antes de que expiren', '/certificados');
  if (kv(ce, 'vencidos') > 0) push('danger', 'timer', 'Certificados vencidos', kv(ce, 'vencidos'), 'Siguen activos con fecha de vencimiento pasada', '/certificados');
  const px = mod('pacs');
  if (kv(px, 'urgentes') > 0) push('danger', 'siren', 'Estudios de PACS urgentes activos', kv(px, 'urgentes'), 'Requieren atención prioritaria', '/pacs');
  if (kv(px, 'sin_informe') > 0) push('warning', 'file-text', 'Estudios completados sin informe', kv(px, 'sin_informe'), 'Falta redactar y firmar el informe', '/pacs');
  if (kv(px, 'vencidos') > 0) push('info', 'timer', 'Informes de PACS con más de 6 meses', kv(px, 'vencidos'), 'Vigencia vencida', '/pacs');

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
