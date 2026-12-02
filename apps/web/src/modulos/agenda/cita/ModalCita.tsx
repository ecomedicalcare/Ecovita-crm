import { FORM } from './clases';
import { useEffect, useRef, useState } from 'react';
import type { OpcionesAgenda } from '@ecovita/shared';
import { Boton, Icono, Interruptor, Modal, confirmar, toast } from '@/kit';
import { nuevoUuid } from '@/lib/uuid';
import { cita, enviar, type PacienteCita, type RespGuardar } from '../api';
import { dinero, diaLargo, h12 } from '../util';
import { cobertura, duracion, formDe, formVacio, pagaPaciente, total, type FormCita, type Poner } from './estado';
import { Seguro } from './Seguro';
import { Horario, recursosDe } from './Horario';
import { Repetir, type Regla } from './Repetir';
import { Estudios, Paciente } from './Secciones';
import '@/kit/estilos/modulos/agenda.css';

/**
 * Nueva cita / editar cita (modal-agenda-cita.php del CRM, rehecho): una sola pantalla en tres bloques — paciente, cuándo
 * y estudios — con el total al pie. Si la hora choca con otra cita, pregunta antes de agendar de todos modos.
 * Ctrl+Enter guarda. Protegido contra doble envío.
 */
export interface PedidoCita { id?: number; fecha?: string; hora?: string; medico?: number | null; prefill?: Partial<FormCita>; esperaId?: number }
interface Props { pedido: PedidoCita | null; op: OpcionesAgenda; onCerrar: () => void; alGuardar: (id: number) => void }

export function ModalCita({ pedido, op, onCerrar, alGuardar }: Props) {
  const [f, setF] = useState<FormCita>(formVacio);
  const [cargando, setCargando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [regla, setRegla] = useState<Regla | null>(null); // ag-1d: citas repetidas (solo al crear)
  const sucio = useRef(false);
  const clave = useRef(''); // ag-1a / A1: una clave por cita nueva (si la misma petición llega dos veces, no se crea otra)
  const id = pedido?.id ?? 0;
  const poner: Poner = (k, v) => { setF((a) => ({ ...a, [k]: v })); sucio.current = true; };

  useEffect(() => {
    if (!pedido) return;
    sucio.current = false;
    clave.current = nuevoUuid();
    setRegla(null);
    setF(formVacio({ fecha: pedido.fecha ?? op.hoy, hora: pedido.hora ?? '', medico_id: pedido.medico ?? null, ...pedido.prefill }));
    if (pedido.id) {
      setCargando(true);
      void cita(pedido.id).then((d) => setF(formDe(d))).catch((e: Error) => { toast('error', e.message); onCerrar(); }).finally(() => setCargando(false));
    }
  }, [pedido]); // eslint-disable-line react-hooks/exhaustive-deps

  const elegir = (p: PacienteCita | null) => {
    sucio.current = true;
    if (!p) return setF((a) => ({ ...a, paciente_id: null }));
    setF((a) => ({ ...a, paciente_id: p.id, nombre: p.nombre, apellido: p.apellido, telefono: p.telefono ?? a.telefono, email: p.email ?? a.email,
      cedula_pasaporte: p.documento ?? a.cedula_pasaporte, direccion: p.direccion ?? a.direccion, fecha_nacimiento: p.fecha_nacimiento ?? a.fecha_nacimiento,
      sexo: p.sexo ?? a.sexo, nacionalidad: p.nacionalidad ?? a.nacionalidad }));
  };
  const dur = duracion(f, op.estudios, op.duracion, op.extraPorEstudio);

  const guardar = async (forzar = false) => {
    if (ocupado) return;
    const falta = !f.nombre.trim() || !f.apellido.trim() ? 'Escribe el nombre y apellido del paciente.' : !f.telefono.trim() ? 'Escribe el teléfono.'
      : !f.fecha || !f.hora ? 'Elige la fecha y la hora.' : !f.estudios.some((e) => e.estudio.trim()) ? 'Agrega al menos un estudio.' : '';
    if (falta) return toast('warn', falta);
    setOcupado(true);
    try {
      const r = await enviar<RespGuardar>('guardar', {
        ...f, id: id || undefined, forzar, uuid: id ? undefined : clave.current, repetir: id ? undefined : regla ?? undefined, estudios: f.estudios.filter((e) => e.estudio.trim()).map((e) => ({ ...e, costo: Number(e.costo) || 0, cobertura: f.ars_id ? Number(e.cobertura) || 0 : 0 })),
        duracion_manual: Number(f.duracion_manual) || null,
      });
      if (!r.ok) {
        // ag-1a / A5: agendar de todos modos (sobrecupo, fuera de horario o feriado) solo con el permiso «Agendar sobrecupo»
        if (!op.perm.sobrecupo) { toast('warn', `${r.msg} Elige otro horario o usa «Primer hueco libre».`); setOcupado(false); return; }
        const x = await confirmar({ title: 'Ese horario no está libre', icon: 'warning', confirmButtonText: 'Agendar de todos modos', cancelButtonText: 'Elegir otra hora',
          html: `${r.msg.replace(/[<>&]/g, '')}<br><small>Puedes buscar el «Primer hueco libre» o agendar igual (por ejemplo, un sobrecupo).</small>` });
        setOcupado(false);
        if (x.isConfirmed) return void guardar(true);
        return;
      }
      toast('ok', r.msg);
      sucio.current = false;
      // Agendada desde la lista de espera: sale de la lista
      if (pedido?.esperaId) await enviar('espera_estado', { id: pedido.esperaId, estado: 'agendado' }).catch(() => undefined);
      onCerrar();
      if (r.id) alGuardar(r.id);
    } catch (e) {
      toast('error', e instanceof Error ? e.message : 'No se pudo guardar.');
    } finally { setOcupado(false); }
  };
  useEffect(() => {
    if (!pedido) return;
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); void guardar(); } };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }); // se re-suscribe con el formulario actual

  const antesDeCerrar = async () => !sucio.current || (await confirmar({ title: '¿Salir sin guardar?', text: 'Hay cambios en la cita que se perderán.', icon: 'question', confirmButtonText: 'Salir sin guardar', cancelButtonText: 'Seguir editando' })).isConfirmed;
  return (
    <Modal abierto={!!pedido} onCerrar={onCerrar} antesDeCerrar={antesDeCerrar} tamano="lg" icono={id ? 'calendar-clock' : 'calendar-plus'}
      titulo={id ? 'Editar cita' : 'Nueva cita'} subtitulo={f.fecha && f.hora ? `${diaLargo(f.fecha)} · ${h12(f.hora)}` : 'Paciente, cuándo y qué estudios'}
      onSubmit={(e) => { e.preventDefault(); void guardar(); }}
      pie={<>
        <span className={FORM.pie}><Icono n="receipt" /> {cobertura(f) > 0 ? <>Paga el paciente <b>{dinero(pagaPaciente(f))}</b></> : <>Total <b>{dinero(total(f))}</b></>}</span>
        <div className="ck-modal__foot-r">
          <Boton onClick={onCerrar}>Cancelar</Boton>
          <Boton variante="primary" icono="check" ocupado={ocupado} disabled={cargando} onClick={() => void guardar()}>{id ? 'Guardar cambios' : 'Agendar cita'}</Boton>
        </div>
      </>}>
      {cargando ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div> : (
        <div className={FORM.raiz}>
          <Paciente f={f} poner={poner} elegir={elegir} />
          <Horario f={f} poner={poner} op={op} dur={dur} excluir={id} />
          <Estudios f={f} poner={poner} op={op} />
          <Seguro f={f} poner={poner} op={op} />
          {!id && <Repetir f={f} dur={dur} recursos={recursosDe(f, op)} regla={regla} poner={(r) => { setRegla(r); sucio.current = true; }} />}
          <section className={FORM.seccion}>
            <h3><Icono n="sticky-note" /> Notas y opciones</h3>
            <textarea className="ck-textarea" rows={2} maxLength={1000} placeholder="Indicaciones para recepción o el médico…" aria-label="Notas" value={f.notas} onChange={(e) => poner('notas', e.target.value)} />
            <div className={FORM.opciones}>
              {!id && <Interruptor etiqueta="Confirmada" checked={f.confirmar} onChange={(e) => poner('confirmar', e.target.checked)} />}
              <Interruptor etiqueta="Urgente" checked={f.urgente} onChange={(e) => poner('urgente', e.target.checked)} />
              {!id && <Interruptor etiqueta="Avisarle si se libera antes (lista de espera)" checked={f.lista_espera} onChange={(e) => poner('lista_espera', e.target.checked)} />}
              {!id && <Interruptor etiqueta="Confirmación por correo" checked={f.enviar_email && !!f.email.trim()} disabled={!f.email.trim()} onChange={(e) => poner('enviar_email', e.target.checked)} />}
              {!id && <Interruptor etiqueta="Confirmación por WhatsApp" checked={f.enviar_whatsapp} onChange={(e) => poner('enviar_whatsapp', e.target.checked)} />}
              <label className={FORM.duracion}>Duración <input className="ck-input" inputMode="numeric" placeholder={String(dur)} aria-label="Duración en minutos" value={f.duracion_manual}
                onChange={(e) => poner('duracion_manual', e.target.value.replace(/\D/g, '').slice(0, 3))} /> min</label>
            </div>
          </section>
        </div>
      )}
    </Modal>
  );
}
