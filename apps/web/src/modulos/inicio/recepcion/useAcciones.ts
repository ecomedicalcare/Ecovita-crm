import { useCallback, useState } from 'react';
import type { CitaRecepcion, TareaRecepcion } from '@ecovita/shared';
import { toast } from '@/kit';
import { ErrorApi } from '@/lib/api';
import { invalidar } from '@/lib/consulta';
import { enviar as enAgenda } from '../../agenda/api';
import { enviar as enTareas } from '../../tareas/api';

const PANEL = '/api/dashboard/';

/**
 * Lo que Recepción hace sin salir del panel (con-7): marcar la llegada, confirmar una cita y completar una tarea. Usa las
 * mismas rutas de la Agenda y de Tareas. Si otra persona se adelantó (409), avisa y trae el panel al día.
 */
export function useAcciones(privado: boolean) {
  const [ocupada, setOcupada] = useState('');
  const correr = useCallback(async (clave: string, hacer: () => Promise<{ msg: string }>, deshacer?: () => Promise<{ msg: string }>) => {
    setOcupada(clave);
    const fallo = (e: unknown) => {
      if (e instanceof ErrorApi && e.status === 409) invalidar(PANEL);
      toast('error', privado && e instanceof ErrorApi && e.status === 409 ? 'Otra persona cambió esta cita. El panel ya está al día.' : e instanceof Error ? e.message : 'No se pudo guardar. Inténtalo de nuevo.');
    };
    try {
      const { msg } = await hacer();
      invalidar(PANEL);
      toast('ok', msg, deshacer ? { ms: 7000, accion: { txt: 'Deshacer', fn: () => void deshacer().then((r) => { invalidar(PANEL); toast('ok', r.msg); }).catch(fallo) } } : {});
    } catch (e) { fallo(e); } finally { setOcupada(''); }
  }, [privado]);
  return {
    ocupada,
    llego: (c: CitaRecepcion) => correr(`llego${c.id}`, async () => {
      const r = await enAgenda<{ msg: string; turno: string | null }>('flujo', { id: c.id, paso: 'llegada' });
      return privado ? { msg: `Llegada marcada${r.turno ? ` · turno ${r.turno}` : ''}` } : r; // el mensaje de la API lleva el nombre
    }, () => enAgenda('flujo', { id: c.id, paso: 'deshacer', quita: 'llegada', volver: c.estado })),
    confirmar: (c: CitaRecepcion) => correr(`confirmar${c.id}`, () => enAgenda('estado', { id: c.id, estado: 'confirmada', desde: 'pendiente' }), () => enAgenda('estado', { id: c.id, estado: 'pendiente', desde: 'confirmada' })),
    hecha: (t: TareaRecepcion) => correr(`hecha${t.id}`, () => enTareas('completar', { id: t.id, completada: true }), () => enTareas('completar', { id: t.id, completada: false })),
  };
}
export type Acciones = ReturnType<typeof useAcciones>;
