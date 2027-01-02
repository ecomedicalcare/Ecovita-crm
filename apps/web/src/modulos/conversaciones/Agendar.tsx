import { useEffect, useMemo } from 'react';
import type { DetalleConversacion } from '@ecovita/shared';
import { toast } from '@/kit';
import { invalidar, useConsulta } from '@/lib/consulta';
import * as agenda from '../agenda/api';
import { ModalCita, type PedidoCita } from '../agenda/cita/ModalCita';
import { claveFicha, ficha } from './api';

const prefillDe = (p: agenda.PacienteCita): PedidoCita['prefill'] => ({ paciente_id: p.id, nombre: p.nombre, apellido: p.apellido, telefono: p.telefono ?? '', email: p.email ?? '', cedula_pasaporte: p.documento ?? '',
  direccion: p.direccion ?? '', fecha_nacimiento: p.fecha_nacimiento ?? '', sexo: p.sexo ?? '', nacionalidad: p.nacionalidad ?? '' });

/** Ronda 3 · La cita se crea en un panel al lado, con el paciente o su nombre y teléfono ya puestos. Cuenta como salida del
 *  chat. Si el teléfono es de varios, no se elige a nadie: lo hace la persona en la ficha o en el panel. */
export function Agendar({ d, paciente, onCerrar }: { d: DetalleConversacion; paciente?: number; onCerrar: () => void }) {
  const { datos: op, error } = useConsulta(agenda.CLAVE_OPCIONES, agenda.opciones, { frescoMs: 120_000 });
  const clave = claveFicha(d.id), { datos: f, error: sinFicha } = useConsulta(clave, () => ficha(clave), { frescoMs: 60_000, activa: !paciente });
  const pid = paciente ?? (f?.pacientes.length === 1 ? f.pacientes[0]!.id : 0), sabe = !!paciente || !!f || !!sinFicha;
  const { datos: gente, error: sinPaciente } = useConsulta(`/api/agenda/pacientes?q=&id=${pid}`, () => (pid ? agenda.pacientes('', pid) : Promise.resolve([])), { activa: sabe });
  const listo = !!op && sabe && (!!gente || !!sinPaciente), p = gente?.[0];
  useEffect(() => { if (error) { toast('error', error); onCerrar(); } }, [error]); // eslint-disable-line react-hooks/exhaustive-deps
  // Se eligió a alguien y no se pudo leer: nunca se abre con el nombre de quien escribe
  const sinEl = listo && !!pid && !p;
  useEffect(() => { if (sinEl) { toast('error', 'No se pudo leer el expediente de ese paciente. Inténtalo de nuevo.'); onCerrar(); } }, [sinEl]); // eslint-disable-line react-hooks/exhaustive-deps
  const pedido = useMemo<PedidoCita | null>(() => {
    if (!listo || sinEl) return null;
    const [nombre = '', ...resto] = d.nombre.trim().split(/\s+/);
    return { fecha: op.hoy, canal: 'conversaciones', prefill: p ? prefillDe(p) : { nombre, apellido: resto.join(' '), telefono: d.telefono ?? d.unidas.find((u) => u.telefono)?.telefono ?? '' } };
  }, [listo]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!op) return null;
  return <ModalCita lateral pedido={pedido} op={op} onCerrar={onCerrar} alGuardar={() => invalidar(claveFicha(d.id))} />;
}
