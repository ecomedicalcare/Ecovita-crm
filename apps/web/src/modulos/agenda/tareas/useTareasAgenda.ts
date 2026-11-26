import { useCallback, useMemo } from 'react';
import type { Tarea } from '@ecovita/shared';
import { toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { enviar, listar } from '../../tareas/api';

/**
 * Las tareas del período visible de la Agenda (agenda-tareas.js): las de mi cargo agrupadas por día. El círculo la marca
 * hecha o la reabre al instante, con «Deshacer» en el aviso (como el CRM).
 */
export interface TareasAgenda { porDia: Map<string, Tarea[]>; todas: Tarea[]; completar: (t: Tarea) => void; abrir: () => void }

export function useTareasAgenda(desde: string | undefined, hasta: string | undefined, activa: boolean, abrir: () => void): TareasAgenda | null {
  const clave = desde && hasta ? `/api/tareas/listar?desde=${desde}&hasta=${hasta}&vista=cargo` : '';
  const { datos } = useConsulta(clave || '/api/tareas/listar?nada', () => listar(clave), { activa: activa && !!clave, mantener: true, cadaMs: 60_000 });
  const todas = useMemo(() => (datos?.tareas ?? []).slice().sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.hora ?? '99').localeCompare(b.hora ?? '99')), [datos]);
  const porDia = useMemo(() => {
    const m = new Map<string, Tarea[]>();
    todas.forEach((t) => { const l = m.get(t.fecha); if (l) l.push(t); else m.set(t.fecha, [t]); });
    return m;
  }, [todas]);
  const completar = useCallback((t: Tarea) => {
    if (!t.puede_completar) { toast('warn', 'Esta tarea no es tuya.'); return; }
    enviar('completar', { id: t.id, completada: !t.completada })
      .then((x) => toast('ok', x.msg, { ms: 6000, accion: { txt: 'Deshacer', fn: () => void enviar('completar', { id: t.id, completada: t.completada }).catch((e: Error) => toast('error', `No se pudo deshacer: ${e.message}`)) } }))
      .catch((e: unknown) => toast('error', e instanceof Error ? e.message : 'No se pudo marcar la tarea.'));
  }, []);
  if (!activa || !clave) return null;
  return { porDia, todas, completar, abrir };
}
