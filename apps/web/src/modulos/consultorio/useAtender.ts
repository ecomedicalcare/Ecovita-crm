import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from '@/kit';
import { ErrorApi } from '@/lib/api';
import { errorDe } from '../historia/util';
import { atender as pedir } from './api';

/** Pasa una cita a consulta y la abre. Lo usan la bandeja del Consultorio y el panel del médico (con-5). */
export function useAtender() {
  const navegar = useNavigate();
  const [ocupada, setOcupada] = useState<number | null>(null);
  const atender = useCallback(async (cita: number) => {
    setOcupada(cita);
    try { navegar(`/consultorio/${(await pedir(cita)).id}`); } catch (e) {
      setOcupada(null);
      const sinPaciente = e instanceof ErrorApi && e.codigo === 'sin_paciente';
      toast('error', errorDe(e), sinPaciente ? { accion: { txt: 'Abrir la cita', fn: () => navegar(`/agenda?cita=${cita}`) }, ms: 9000 } : {});
    }
  }, [navegar]);
  return { ocupada, atender };
}
