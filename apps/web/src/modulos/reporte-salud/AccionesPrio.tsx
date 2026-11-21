import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Boton, Icono, confirmar, toast } from '@/kit';
import { invalidar } from '@/lib/consulta';
import * as api from './api';

/**
 * Prioritarios accionables (M11, reporte-salud-3): «Crear tarea» de seguimiento (en Tareas, con el paciente; urgente =
 * alta, en 2 días), «Agendar cita» (abre la Agenda con el paciente) y «Marcar atendido» con nota («Deshacer»). Solo en
 * la vista interna y según los permisos de cada acción.
 */
export interface PermPrio { tareas: boolean; citas: boolean; atender: boolean }
const fecha = (f: string) => f.slice(0, 10).split('-').reverse().slice(0, 2).join('/');

export function EstadoPrio({ seg }: { seg?: api.SeguimientoRs | null }) {
  if (!seg) return null;
  return (
    <div className="rs-prio__estado">
      {seg.atendido_en && <span className="ck-tag ck-tag--ok" title={seg.nota || undefined}><Icono n="check-check" /> Atendido {fecha(seg.atendido_en)}{seg.atendido_por ? ` · ${seg.atendido_por}` : ''}</span>}
      {seg.tarea_id && <span className={`ck-tag ck-tag--${seg.tarea_hecha ? 'ok' : 'info'}`}><Icono n="list-checks" /> {seg.tarea_hecha ? 'Tarea hecha' : 'Tarea creada'}</span>}
      {seg.atendido_en && seg.nota && <small className="rs-prio__nota">«{seg.nota}»</small>}
    </div>
  );
}

export function AccionesPrio({ p, perm }: { p: api.PrioSegRs; perm: PermPrio }) {
  const [ocupado, setOcupado] = useState('');
  const hacer = async (accion: 'tarea' | 'atender' | 'reabrir', nota?: string) => {
    setOcupado(accion);
    try {
      toast('ok', (await api.seguimiento({ evaluacion_id: p.id, accion, nota, nivel: p.nivel, accion_txt: p.accion, motivos: p.motivos })).mensaje);
      invalidar('/api/reporte-salud/datos');
    } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(''); }
  };
  const atender = async () => {
    const r = await confirmar({ title: `¿Marcar a ${p.nombre} como atendido?`, icon: 'question', input: 'text', inputPlaceholder: 'Nota (opcional): p. ej. «Visto por cardiología»',
      confirmButtonText: 'Marcar atendido' });
    if (r.isConfirmed) await hacer('atender', String(r.value ?? ''));
  };
  const seg = p.seg, atendido = !!seg?.atendido_en;
  if (!perm.tareas && !perm.citas && !perm.atender) return null;
  return (
    <div className="rs-prio__acts">
      {perm.tareas && !seg?.tarea_id && <Boton tamano="sm" variante="ghost" icono="list-checks" ocupado={ocupado === 'tarea'} onClick={() => void hacer('tarea')}>Crear tarea</Boton>}
      {perm.citas && <Link className="ck-btn ck-btn--ghost ck-btn--sm" to={api.rutaAgendar(p.paciente_id)}><Icono n="calendar-plus" /> Agendar cita</Link>}
      {perm.atender && (atendido
        ? <Boton tamano="sm" variante="ghost" icono="undo-2" ocupado={ocupado === 'reabrir'} onClick={() => void hacer('reabrir')}>Deshacer atendido</Boton>
        : <Boton tamano="sm" variante="ghost" icono="check-check" ocupado={ocupado === 'atender'} onClick={() => void atender()}>Marcar atendido</Boton>)}
    </div>
  );
}
