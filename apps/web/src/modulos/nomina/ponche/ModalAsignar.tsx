import { useEffect, useState } from 'react';
import { asignarTurnoSchema, type AsignacionFila, type HorariosPonche } from '@ecovita/shared';
import { Boton, Campo, CampoControl, Modal, toast } from '@/kit';

import { APOYO, CAMPOS } from '../clases';
import { asignarTurno } from './api';

/**
 * Asignar un turno a una persona desde una fecha (pon-1): el turno anterior termina el día antes. En rotativos y guardias
 * se elige qué fecha es el día 1 del ciclo. La sede define dónde puede marcar con el teléfono (pon-2).
 */
const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Santo_Domingo' });

export function ModalAsignar({ a, d, onCerrar }: { a: AsignacionFila | null; d: HorariosPonche; onCerrar: () => void }) {
  const [f, setF] = useState({ turno: '', sede: '', desde: hoy(), ciclo: hoy() });
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    if (!a) return;
    const sede = a.sucursal_id ?? (d.sedes.length === 1 ? d.sedes[0]!.id : null);
    setF({ turno: a.turno_id ? String(a.turno_id) : '', sede: sede ? String(sede) : '', desde: hoy(), ciclo: hoy() });
  }, [a, d.sedes]);
  if (!a) return null;
  const turno = d.turnos.find((t) => String(t.id) === f.turno);
  const guardar = async () => {
    const r = asignarTurnoSchema.safeParse({ empleado_id: a.empleado_id, turno_id: Number(f.turno) || undefined, sucursal_id: f.sede ? Number(f.sede) : null,
      desde: f.desde, inicio_ciclo: turno && turno.tipo !== 'fijo' ? f.ciclo : null });
    if (!r.success) { toast('error', r.error.issues[0]!.message); return; }
    setOcupado(true);
    try { toast('ok', (await asignarTurno(r.data)).mensaje); onCerrar(); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto onCerrar={onCerrar} icono="calendar-clock" titulo={`Turno de ${a.nombre}`}
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Asignar</Boton></>}>
      <form className="ck-apilado" noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        {a.turno && <p className={APOYO}>Hoy tiene «{a.turno}» desde el {new Date(`${a.desde}T12:00:00`).toLocaleDateString('es-DO', { day: 'numeric', month: 'long', year: 'numeric' })}. El nuevo turno lo reemplaza desde la fecha que elijas.</p>}
        <div className={CAMPOS}>
          <CampoControl etiqueta="Turno *"><select className="ck-select w-full" value={f.turno} onChange={(e) => setF({ ...f, turno: e.target.value })}>
            <option value="">Elige el turno</option>{d.turnos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}</select></CampoControl>
          <CampoControl etiqueta="Sede"><select className="ck-select w-full" value={f.sede} onChange={(e) => setF({ ...f, sede: e.target.value })}>
            <option value="">Sin sede</option>{d.sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></CampoControl>
          <CampoControl etiqueta="Desde *"><Campo claseEntrada="tabular-nums" type="date" value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} /></CampoControl>
          {turno && turno.tipo !== 'fijo' && <CampoControl etiqueta="Día 1 del ciclo" ayuda="La fecha en que le toca el primer día del ciclo.">
            <Campo claseEntrada="tabular-nums" type="date" value={f.ciclo} onChange={(e) => setF({ ...f, ciclo: e.target.value })} /></CampoControl>}
        </div>
      </form>
    </Modal>
  );
}
