import { useEffect, useState } from 'react';
import { Icono } from '@/kit';
import { api } from '@/lib/api';

/**
 * flu-1 en el POS (decisiones D3 y §4 del plan de flujos): el médico de la cita que se crea con la venta y, si el cliente es
 * un paciente con una cita pendiente hoy, la opción de cobrar ESA cita en vez de crear otra (sin duplicar en la Agenda).
 */
export interface CitaHoy { id: number; hora: string; estudio: string; medico_id: number | null; medico: string; costo: number }

export function CitaMedico({ medicos, medicoId, citaId, pacienteId, enLinea, falta, onCambiar }: {
  medicos: { id: number; nombre: string }[]; medicoId: number; citaId: number; pacienteId: number | null; enLinea: boolean; falta: boolean;
  onCambiar: (c: { medico_id?: number; cita_id?: number }) => void;
}) {
  const [hoy, setHoy] = useState<CitaHoy[]>([]);
  useEffect(() => {
    setHoy([]);
    if (!pacienteId || !enLinea) return;
    void api<CitaHoy[]>(`/api/ventas/pos_citas_hoy?paciente=${pacienteId}`, { cache: 'no-store' }).then(setHoy).catch(() => setHoy([]));
  }, [pacienteId, enLinea]);
  if (!medicos.length && !hoy.length) return null;
  return (
    <div className="pos-citamed">
      {hoy.length > 0 && <div className="pos-citamed__hoy" role="group" aria-label="Citas pendientes de hoy">
        <small><Icono n="calendar-check" /> Tiene cita hoy: ¿cobrar esa?</small>
        {hoy.map((c) => <button key={c.id} type="button" className={`pos-paso${citaId === c.id ? ' is-on' : ''}`} aria-pressed={citaId === c.id}
          onClick={() => onCambiar(citaId === c.id ? { cita_id: 0 } : { cita_id: c.id, ...(c.medico_id ? { medico_id: c.medico_id } : {}) })}>
          {c.hora} · {c.estudio || 'Cita'}{c.medico ? ` · ${c.medico}` : ''}</button>)}
      </div>}
      {medicos.length > 0 && <select className={`ck-select${falta ? ' is-falta' : ''}`} aria-label="Médico de la cita" aria-invalid={falta} value={medicoId} onChange={(e) => onCambiar({ medico_id: Number(e.target.value) })}>
        <option value={0}>Médico de la cita…</option>{medicos.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select>}
    </div>
  );
}
