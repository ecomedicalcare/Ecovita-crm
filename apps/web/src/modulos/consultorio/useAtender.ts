import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { ErrorApi } from '@/lib/api';
import { errorDe } from '../historia/util';
import { atender as pedir } from './api';

/** Pasa una cita a consulta y la abre. Lo usan la bandeja del Consultorio y el panel del médico (con-5). */
export function useAtender() {
  const navegar = useNavigate();
  // El médico no siempre tiene la Agenda: sin ese permiso, el enlace lo dejaba en «No tienes permiso»
  const agenda = useAuth().puede('puede_ver_citas');
  const [ocupada, setOcupada] = useState<number | null>(null);
  const atender = useCallback(async (cita: number) => {
    setOcupada(cita);
    try { navegar(`/consultorio/${(await pedir(cita)).id}`); } catch (e) {
      setOcupada(null);
      const sinPaciente = e instanceof ErrorApi && e.codigo === 'sin_paciente';
      toast('error', sinPaciente && !agenda ? 'Esta cita no tiene un paciente registrado. Pídele a Recepción que lo registre.' : errorDe(e), sinPaciente && agenda ? { accion: { txt: 'Abrir la cita', fn: () => navegar(`/agenda?cita=${cita}`) }, ms: 9000 } : {});
    }
  }, [navegar, agenda]);
  return { ocupada, atender };
}
