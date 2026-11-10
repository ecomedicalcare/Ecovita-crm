import type { Paginado, PacienteResumen } from '@ecovita/shared';
import { api } from '@/lib/api';

/** Llamadas del módulo Pacientes a la API. Equivale a las acciones de pacientes-actions.php. */
export function listarPacientes(
  filtros: { q?: string; pagina: number; porPagina: number },
  signal?: AbortSignal,
) {
  const params = new URLSearchParams({ pagina: String(filtros.pagina), porPagina: String(filtros.porPagina) });
  if (filtros.q) params.set('q', filtros.q);
  return api<Paginado<PacienteResumen>>(`/api/pacientes?${params}`, { signal });
}
