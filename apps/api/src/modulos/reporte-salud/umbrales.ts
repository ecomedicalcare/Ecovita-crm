import { limpiarUmbralesRs, tienePermiso } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { ej } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { recargarConfig } from '../acceso/config';
import { registrarLog } from '../perfil/registro';
import { invalidarReporteSalud, type Quien } from './servicio';

/** Guarda los umbrales y pesos del reporte (M2). Solo quien configura Evaluación médica (puede_cfg_evaluaciones). */
export async function guardarUmbralesRs(q: Quien, cuerpo: unknown, p: Peticion) {
  if (!tienePermiso(q.claims.permisos, q.claims.rol, 'puede_cfg_evaluaciones')) throw new HttpError(403, 'Solo quien configura Evaluación médica cambia los umbrales del reporte.', 'sin_permiso');
  const u = limpiarUmbralesRs((cuerpo as { umbrales?: unknown })?.umbrales);
  await ej(`INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en, actualizado_por) VALUES ('rs_umbrales', :v, 'json', 'evaluaciones', now(), :u)
    ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now(), actualizado_por = :u`, { v: JSON.stringify(u), u: q.uid });
  recargarConfig();
  invalidarReporteSalud();
  await registrarLog(q.uid, 'umbrales', 'reporte_salud', `Umbrales del Reporte de salud: ${JSON.stringify(u)}`, p);
  return { umbrales: u, mensaje: 'Umbrales guardados: el reporte se recalculó con ellos.' };
}
