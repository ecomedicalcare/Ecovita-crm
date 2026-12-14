import { useState } from 'react';
import { HORA_OCUPADA, type RespuestaMiCita } from '@ecovita/shared';
import { ErrorApi } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import { claveHorasMiCita, claveMiCita, enviarMiCita, pedirHoras, pedirMiCita } from '../api';

export type Modo = 'ver' | 'cambiar' | 'cancelar';

/**
 * Estado de «Mi cita» (lim-3b): la cita del enlace, el modo (ver, cambiar o confirmar la cancelación), el día y la hora
 * nuevos y el envío. Si el paciente toca una hora ocupada, o el servidor dice que se acaba de ocupar, se muestra el aviso
 * `HORA_OCUPADA` y no se envía nada.
 */
export function useMiCita(token: string) {
  const clave = claveMiCita(token);
  const cita = useConsulta(clave, pedirMiCita(clave), { activa: !!token, frescoMs: 0 });
  const [modo, setModo] = useState<Modo>('ver');
  const [fecha, setFecha] = useState('');
  const [hora, setHora] = useState('');
  const [aviso, setAviso] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [hecho, setHecho] = useState<RespuestaMiCita | null>(null);
  const claveH = claveHorasMiCita(token, fecha);
  const horas = useConsulta(claveH, pedirHoras(claveH), { activa: !!fecha && modo === 'cambiar', frescoMs: 0 });

  const abrir = (m: Modo) => {
    setModo(m);
    setAviso('');
  };
  const elegirFecha = (f: string) => {
    setFecha(f);
    setHora('');
    setAviso('');
  };
  const elegirHora = (h: string, libre: boolean) => {
    if (!libre) {
      setHora('');
      setAviso(HORA_OCUPADA);
      return;
    }
    setHora(h);
    setAviso('');
  };
  const enviar = async (accion: 'cambiar' | 'cancelar') => {
    if (accion === 'cambiar' && (!fecha || !hora)) return;
    setEnviando(true);
    setAviso('');
    try {
      const r = await enviarMiCita(accion === 'cambiar' ? { c: token, accion, fecha, hora } : { c: token, accion });
      setHecho(r);
      setModo('ver');
      cita.recargar();
    } catch (e) {
      const ocupada = e instanceof ErrorApi && e.codigo === 'ocupada';
      setAviso(e instanceof ErrorApi ? e.message : 'No se pudo guardar. Revise su conexión e inténtelo de nuevo.');
      if (ocupada) {
        setHora('');
        horas.recargar();
      }
    } finally {
      setEnviando(false);
    }
  };
  return { cita, modo, abrir, fecha, elegirFecha, hora, elegirHora, horas, aviso, enviando, hecho, enviar };
}
export type EstadoMiCita = ReturnType<typeof useMiCita>;
