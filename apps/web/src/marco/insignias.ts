import type { ContadoresMenu } from '@ecovita/shared';

/**
 * Contador de cada módulo del menú = $sbBadge de includes/sidebar.php: [número, tono, texto de ayuda].
 * Tono: danger (urgente) · warn (atención) · info (actividad) · muted (total informativo).
 */
export type Tono = 'danger' | 'warn' | 'info' | 'muted';
export type Insignia = [numero: number, tono: Tono, ayuda: string];

const p = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const si = (n: number, tono: Tono, ayuda: string): Insignia | null => (n ? [n, tono, ayuda] : null);

export function insigniaDe(clave: string, sb: ContadoresMenu | null): Insignia | null {
  if (!sb) return null;
  switch (clave) {
    case 'tareas': {
      const th = sb.tareas_hoy;
      const tv = sb.tareas_vencidas;
      return th + tv ? [th + tv, tv ? 'danger' : 'info', `${th} para hoy · ${tv} vencida${tv === 1 ? '' : 's'}`] : null;
    }
    case 'agenda-menu':
    case 'agenda':
      return si(sb.citas_pendientes_hoy, 'info', p(sb.citas_pendientes_hoy, 'cita pendiente hoy', 'citas pendientes hoy'));
    case 'conversaciones':
      return si(sb.conversaciones_pendientes, 'warn', p(sb.conversaciones_pendientes, 'conversación por contestar', 'conversaciones por contestar'));
    case 'pacientes':
      return si(sb.pacientes_nuevos, 'info', p(sb.pacientes_nuevos, 'paciente nuevo esta semana', 'pacientes nuevos esta semana'));
    case 'medicos':
      return si(sb.medicos_activos, 'muted', p(sb.medicos_activos, 'médico activo', 'médicos activos'));
    case 'historia_clinica':
      return si(sb.hc_semana, 'info', p(sb.hc_semana, 'historia esta semana', 'historias esta semana'));
    case 'certificados':
      return si(sb.cert_semana, 'info', p(sb.cert_semana, 'certificado esta semana', 'certificados esta semana'));
    case 'recetas':
      return si(sb.rec_hoy, 'info', p(sb.rec_hoy, 'receta hoy', 'recetas hoy'));
    case 'ordenes':
      return si(sb.ord_hoy, 'info', p(sb.ord_hoy, 'orden o referimiento hoy', 'órdenes y referimientos hoy'));
    case 'vademecum':
      return si(sb.vad_total, 'muted', p(sb.vad_total, 'medicamento', 'medicamentos'));
    case 'evaluacion_medica':
      return si(sb.eval_hoy, 'info', p(sb.eval_hoy, 'evaluación hoy', 'evaluaciones hoy'));
    case 'notas_evolucion':
      return si(sb.notas_evol_hoy, 'info', p(sb.notas_evol_hoy, 'nota hoy', 'notas hoy'));
    case 'documentos_legales':
      return si(sb.docs_legales_hoy, 'info', p(sb.docs_legales_hoy, 'documento firmado hoy', 'documentos firmados hoy'));
    case 'pacs': {
      const u = sb.pacs_urgentes;
      const s = sb.pacs_sin_informe;
      return u + s ? [u + s, u ? 'danger' : 'warn', `${u} urgente(s) · ${s} sin informe`] : null;
    }
    case 'facturacion':
      return si(sb.facturas_hoy, 'info', p(sb.facturas_hoy, 'factura hoy', 'facturas hoy'));
    case 'inventario':
      if (sb.inv_agotados) return [sb.inv_agotados, 'danger', p(sb.inv_agotados, 'artículo agotado', 'artículos agotados')];
      if (sb.inv_criticos) return [sb.inv_criticos, 'warn', p(sb.inv_criticos, 'artículo en stock crítico', 'artículos en stock crítico')];
      return null;
    case 'finanzas':
      return si(sb.citas_sin_cobrar_hoy, 'warn', p(sb.citas_sin_cobrar_hoy, 'cita atendida hoy sin cobrar', 'citas atendidas hoy sin cobrar'));
    case 'compras-menu':
    case 'gasto_express':
      return si(sb.gastos_pendientes, 'warn', p(sb.gastos_pendientes, 'gasto pendiente de pago', 'gastos pendientes de pago'));
    case 'papelera':
      return si(sb.papelera_total, 'muted', p(sb.papelera_total, 'registro en la papelera', 'registros en la papelera'));
  }
  return null;
}
