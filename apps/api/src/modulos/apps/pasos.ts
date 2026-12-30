import { PASOS_APPS, tienePermiso, type AccessClaims, type ClavePasoApps } from '@ecovita/shared';
import { uno } from '@/lib/pg';
import { cfgTexto } from '../acceso/config';

/**
 * Primeros pasos de la vista aplicaciones (map-2, plan-modo-aplicaciones.md §2; Carlos 30-dic-2026): lo que le falta a la
 * empresa y esta persona puede hacer. Solo sí o no (ningún dato de pacientes); si una consulta falla, ese paso no sale.
 */
const hay = (sql: string) => uno<{ si: boolean }>(`SELECT EXISTS (${sql}) AS si`).then((r) => !!r?.si);

const HECHO: Record<ClavePasoApps, () => Promise<boolean>> = {
  empresa: async () => (await cfgTexto('clinic_name', '')).trim() !== '' && (await cfgTexto('clinic_rnc', '')).trim() !== '',
  paciente: () => hay('SELECT 1 FROM clinico.pacientes WHERE deleted_at IS NULL'),
  factura: () => hay(`SELECT 1 FROM ventas.documentos WHERE deleted_at IS NULL AND tipo = 'factura' AND estado <> 'borrador'`),
  // El equipo: alguien más que quien instaló la clínica
  equipo: () => uno<{ n: number }>('SELECT count(*)::int AS n FROM seguridad.usuarios WHERE deleted_at IS NULL').then((r) => (r?.n ?? 0) > 1),
};

export async function pasosApps(claims: AccessClaims): Promise<ClavePasoApps[]> {
  const mios = PASOS_APPS.filter((p) => tienePermiso(claims.permisos, claims.rol, p.permiso));
  const hechos = await Promise.all(mios.map((p) => HECHO[p.clave]().catch(() => true)));
  return mios.filter((_, i) => !hechos[i]).map((p) => p.clave);
}
