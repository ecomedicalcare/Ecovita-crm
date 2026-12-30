import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { CitaAgenda, OpcionesAgenda } from '@ecovita/shared';
import { toast } from '@/kit';
import * as api from './api';
import { abrir as abrirConversacion, claveDetalle } from '../conversaciones/api';
import type { PedidoCita } from './cita/ModalCita';

/**
 * Enlaces directos a la Agenda (los mismos que aceptaba agenda.php y usan Historia clínica, Pacientes y Ctrl K):
 * ?cita=ID → abre el detalle de esa cita (y su día)
 * ?nueva=1&fecha=&hora= → «Nueva cita» a esa fecha y hora
 * ?paciente_id=ID[&fecha=][&medico=ID] → «Nueva cita» con el paciente (y el médico de su control) ya puesto
 * ?nueva=1&conversacion=ID → «Nueva cita» con el nombre y el teléfono de esa conversación de WhatsApp (tanda L)
 * ?dia=AAAA-MM-DD → abre ese día (la burbuja del Dashboard: «Ver las citas de ese día»)
 * Se leen una vez (cuando ya cargaron las opciones) y se quitan de la dirección.
 */
export function useEnlaces(op: OpcionesAgenda | undefined, abrir: (c: CitaAgenda) => void, nueva: (p: PedidoCita) => void, irFecha: (f: string) => void) {
  const [sp, setSp] = useSearchParams();
  useEffect(() => {
    if (!op) return;
    const cita = Number(sp.get('cita')) || 0, pid = Number(sp.get('paciente_id')) || 0, n = sp.get('nueva');
    const fecha = /^\d{4}-\d{2}-\d{2}$/.test(sp.get('fecha') ?? '') ? sp.get('fecha')! : undefined;
    const hora = /^\d{2}:\d{2}$/.test(sp.get('hora') ?? '') ? sp.get('hora')! : undefined;
    const dia = /^\d{4}-\d{2}-\d{2}$/.test(sp.get('dia') ?? '') ? sp.get('dia')! : '';
    const m = Number(sp.get('medico')) || 0, medico = op.medicos.some((x) => x.id === m) ? m : null;
    if (!cita && !pid && !n && !dia) return;
    const conv = Number(sp.get('conversacion')) || 0, canal = conv || sp.get('canal') === 'conversaciones' ? ('conversaciones' as const) : undefined;
    ['cita', 'paciente_id', 'nueva', 'fecha', 'hora', 'dia', 'medico', 'conversacion', 'canal'].forEach((k) => sp.delete(k));
    setSp(sp, { replace: true });
    if (dia && !cita && !pid && !n) return void irFecha(dia);
    if (cita) {
      void api.cita(cita).then((d) => { irFecha(d.cita.fecha.slice(0, 10)); abrir(d.cita); }).catch(() => toast('error', 'Esa cita no existe o fue eliminada.'));
      return;
    }
    if (!op.perm.crear) return void toast('warn', 'No tienes permiso para crear citas.');
    if (pid) {
      void api.pacientes('', pid).then(([p]) => {
        if (!p) return toast('warn', 'Ese paciente no existe.');
        nueva({ fecha: fecha ?? op.hoy, hora, medico, canal, prefill: { paciente_id: p.id, nombre: p.nombre, apellido: p.apellido, telefono: p.telefono ?? '', email: p.email ?? '',
          cedula_pasaporte: p.documento ?? '', direccion: p.direccion ?? '', fecha_nacimiento: p.fecha_nacimiento ?? '', sexo: p.sexo ?? '', nacionalidad: p.nacionalidad ?? '' } });
      }).catch(() => toast('error', 'No se pudo cargar el paciente.'));
      return;
    }
    if (conv) {
      void abrirConversacion(claveDetalle(conv)).then((c) => {
        const [nombre = '', ...resto] = (c.nombre || '').trim().split(/\s+/);
        nueva({ fecha: fecha ?? op.hoy, hora, canal, prefill: { nombre, apellido: resto.join(' '), telefono: c.telefono ?? '' } });
      }).catch(() => nueva({ fecha: fecha ?? op.hoy, hora, canal }));
      return;
    }
    nueva({ fecha: fecha ?? op.hoy, hora });
    // Auditoría etapa 1 #5: también con `sp`, para que funcione si ya se está en la Agenda (los parámetros se quitan al leerlos)
  }, [op, sp]); // eslint-disable-line react-hooks/exhaustive-deps
}
