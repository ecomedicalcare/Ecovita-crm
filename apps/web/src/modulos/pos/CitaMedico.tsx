import { useEffect, useState } from 'react';
import { Icono, Seleccion } from '@/kit';
import { Paso } from './piezas';
import { api } from '@/lib/api';

/**
 * flu-1 en el POS (decisiones D3 y §4 del plan de flujos): el médico de la cita que se crea con la venta y, si el cliente es
 * un paciente con una cita pendiente hoy, la opción de cobrar ESA cita en vez de crear otra (sin duplicar en la Agenda).
 */
export interface CitaHoy { id: number; hora: string; estudio: string; medico_id: number | null; medico: string; costo: number }

export function CitaMedico({ medicos, medicoId, citaId, cliente, enLinea, falta, onCambiar }: {
  medicos: { id: number; nombre: string }[]; medicoId: number; citaId: number; cliente: { tipo: string; id: number | null }; enLinea: boolean; falta: boolean;
  onCambiar: (c: { medico_id?: number; cita_id?: number }) => void;
}) {
  const [hoy, setHoy] = useState<CitaHoy[]>([]);
  useEffect(() => {
    setHoy([]);
    if (!cliente.id || !['paciente', 'contacto'].includes(cliente.tipo) || !enLinea) return;
    void api<CitaHoy[]>(`/api/ventas/pos_citas_hoy?tipo=${cliente.tipo}&id=${cliente.id}`, { cache: 'no-store' }).then(setHoy).catch(() => setHoy([]));
  }, [cliente.tipo, cliente.id, enLinea]);
  if (!medicos.length && !hoy.length) return null;
  return (
    <div className="grid gap-2 pb-4">
      {hoy.length > 0 && <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Citas pendientes de hoy">
        <small className="flex basis-full items-center gap-1.5 font-semibold text-primary dark:text-primary-claro"><Icono n="calendar-check" /> Tiene cita hoy: ¿cobrar esa?</small>
        {hoy.map((c) => <Paso key={c.id} on={citaId === c.id} className="min-h-10 text-left text-sm font-semibold pointer-coarse:min-h-12"
          onClick={() => onCambiar(citaId === c.id ? { cita_id: 0 } : { cita_id: c.id, ...(c.medico_id ? { medico_id: c.medico_id } : {}) })}>
          {c.hora} · {c.estudio || 'Cita'}{c.medico ? ` · ${c.medico}` : ''}</Paso>)}
      </div>}
      {medicos.length > 0 && <Seleccion aria-label="Médico de la cita" aria-invalid={falta} valor={medicoId ? String(medicoId) : ''} placeholder="Médico de la cita…"
        error={falta ? 'Elige el médico de la cita.' : null} onCambiar={(x) => onCambiar({ medico_id: Number(x) })} opciones={medicos.map((m) => ({ valor: String(m.id), etiqueta: m.nombre }))} />}
    </div>
  );
}
