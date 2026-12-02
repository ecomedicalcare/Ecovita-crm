import { FORM } from './clases';
import { useEffect, useRef, useState } from 'react';
import type { OpcionesAgenda } from '@ecovita/shared';
import { Boton, Icono, Modal, confirmar, toast } from '@/kit';
import { nuevoUuid } from '@/lib/uuid';
import { cita, enviar, type PacienteCita, type RespGuardar } from '../api';
import { dinero, diaLargo, h12 } from '../util';
import { cobertura, duracion, formDe, formVacio, pagaPaciente, total, type FormCita, type Poner } from './estado';
import { useSeguroAuto } from './Seguro';
import { Horario, recursosDe } from './Horario';
import type { Regla } from './Repetir';
import { Paciente } from './Paciente';
import { Estudios } from './Estudios';
import { Opciones } from './Opciones';
import { Resumen } from './Resumen';
import '@/kit/estilos/modulos/agenda.css';

/**
 * Nueva cita / editar cita (modal-agenda-cita.php del CRM, rehecho). Propuesta B aprobada por Carlos (2-dic-2026): a la
 * izquierda el paciente, los estudios y las opciones (seguro, repetir, notas y avisos, cada una plegable); a la derecha
 * «Cuándo» (médico, fecha, hora en 12 h, primer hueco libre y horarios libres) con el resumen, siempre a la vista. En el
 * celular baja en orden: paciente, cuándo, estudios, opciones. Total al pie. Si la hora choca con otra cita, pregunta antes de agendar de todos modos.
 * Ctrl+Enter guarda. Protegido contra doble envío.
 */
export interface PedidoCita {
  id?: number;
  fecha?: string;
  hora?: string;
  medico?: number | null;
  prefill?: Partial<FormCita>;
  esperaId?: number;
}
interface Props {
  pedido: PedidoCita | null;
  op: OpcionesAgenda;
  onCerrar: () => void;
  alGuardar: (id: number) => void;
}

export function ModalCita({ pedido, op, onCerrar, alGuardar }: Props) {
  const [f, setF] = useState<FormCita>(formVacio);
  const [cargando, setCargando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [regla, setRegla] = useState<Regla | null>(null); // ag-1d: citas repetidas (solo al crear)
  const sucio = useRef(false);
  const clave = useRef(''); // ag-1a / A1: una clave por cita nueva (si la misma petición llega dos veces, no se crea otra)
  const id = pedido?.id ?? 0;
  const poner: Poner = (k, v) => {
    setF((a) => ({ ...a, [k]: v }));
    sucio.current = true;
  };

  useEffect(() => {
    if (!pedido) return;
    sucio.current = false;
    clave.current = nuevoUuid();
    setRegla(null);
    setF(
      formVacio({
        fecha: pedido.fecha ?? op.hoy,
        hora: pedido.hora ?? '',
        medico_id: pedido.medico ?? null,
        ...pedido.prefill,
      }),
    );
    if (pedido.id) {
      setCargando(true);
      void cita(pedido.id)
        .then((d) => setF(formDe(d)))
        .catch((e: Error) => {
          toast('error', e.message);
          onCerrar();
        })
        .finally(() => setCargando(false));
    }
  }, [pedido]); // eslint-disable-line react-hooks/exhaustive-deps

  const elegir = (p: PacienteCita | null) => {
    sucio.current = true;
    if (!p) return setF((a) => ({ ...a, paciente_id: null }));
    setF((a) => ({
      ...a,
      paciente_id: p.id,
      nombre: p.nombre,
      apellido: p.apellido,
      telefono: p.telefono ?? a.telefono,
      email: p.email ?? a.email,
      cedula_pasaporte: p.documento ?? a.cedula_pasaporte,
      direccion: p.direccion ?? a.direccion,
      fecha_nacimiento: p.fecha_nacimiento ?? a.fecha_nacimiento,
      sexo: p.sexo ?? a.sexo,
      nacionalidad: p.nacionalidad ?? a.nacionalidad,
    }));
  };
  const dur = duracion(f, op.estudios, op.duracion, op.extraPorEstudio);
  const pide = useSeguroAuto(f, poner);

  const guardar = async (forzar = false) => {
    if (ocupado) return;
    const falta =
      !f.nombre.trim() || !f.apellido.trim()
        ? 'Escribe el nombre y apellido del paciente.'
        : !f.telefono.trim()
          ? 'Escribe el teléfono.'
          : !f.fecha || !f.hora
            ? 'Elige la fecha y la hora.'
            : !f.estudios.some((e) => e.estudio.trim())
              ? 'Agrega al menos un estudio.'
              : '';
    if (falta) return toast('warn', falta);
    setOcupado(true);
    try {
      const r = await enviar<RespGuardar>('guardar', {
        ...f,
        id: id || undefined,
        forzar,
        uuid: id ? undefined : clave.current,
        repetir: id ? undefined : (regla ?? undefined),
        estudios: f.estudios
          .filter((e) => e.estudio.trim())
          .map((e) => ({ ...e, costo: Number(e.costo) || 0, cobertura: f.ars_id ? Number(e.cobertura) || 0 : 0 })),
        duracion_manual: Number(f.duracion_manual) || null,
      });
      if (!r.ok) {
        // ag-1a / A5: agendar de todos modos (sobrecupo, fuera de horario o feriado) solo con el permiso «Agendar sobrecupo»
        if (!op.perm.sobrecupo) {
          toast('warn', `${r.msg} Elige otro horario o usa «Primer hueco libre».`);
          setOcupado(false);
          return;
        }
        const x = await confirmar({
          title: 'Ese horario no está libre',
          icon: 'warning',
          confirmButtonText: 'Agendar de todos modos',
          cancelButtonText: 'Elegir otra hora',
          html: `${r.msg.replace(/[<>&]/g, '')}<br><small>Puedes buscar el «Primer hueco libre» o agendar igual (por ejemplo, un sobrecupo).</small>`,
        });
        setOcupado(false);
        if (x.isConfirmed) return void guardar(true);
        return;
      }
      toast('ok', r.msg);
      sucio.current = false;
      // Agendada desde la lista de espera: sale de la lista
      if (pedido?.esperaId)
        await enviar('espera_estado', { id: pedido.esperaId, estado: 'agendado' }).catch(() => undefined);
      onCerrar();
      if (r.id) alGuardar(r.id);
    } catch (e) {
      toast('error', e instanceof Error ? e.message : 'No se pudo guardar.');
    } finally {
      setOcupado(false);
    }
  };
  useEffect(() => {
    if (!pedido) return;
    const k = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        void guardar();
      }
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }); // se re-suscribe con el formulario actual

  const antesDeCerrar = async () =>
    !sucio.current ||
    (
      await confirmar({
        title: '¿Salir sin guardar?',
        text: 'Hay cambios en la cita que se perderán.',
        icon: 'question',
        confirmButtonText: 'Salir sin guardar',
        cancelButtonText: 'Seguir editando',
      })
    ).isConfirmed;
  return (
    <Modal
      abierto={!!pedido}
      onCerrar={onCerrar}
      antesDeCerrar={antesDeCerrar}
      tamano="xl"
      icono={id ? 'calendar-clock' : 'calendar-plus'}
      titulo={id ? 'Editar cita' : 'Nueva cita'}
      subtitulo={f.fecha && f.hora ? `${diaLargo(f.fecha)} · ${h12(f.hora)}` : 'Paciente, cuándo y qué estudios'}
      onSubmit={(e) => {
        e.preventDefault();
        void guardar();
      }}
      pie={
        <>
          <span className={FORM.pie}>
            <Icono n="receipt" />{' '}
            {cobertura(f) > 0 ? (
              <>
                Paga el paciente <b>{dinero(pagaPaciente(f))}</b>
              </>
            ) : (
              <>
                Total <b>{dinero(total(f))}</b>
              </>
            )}
          </span>
          <div className="ck-modal__foot-r">
            <Boton onClick={onCerrar}>Cancelar</Boton>
            <Boton
              variante="primary"
              icono="check"
              ocupado={ocupado}
              disabled={cargando}
              onClick={() => void guardar()}
            >
              {id ? 'Guardar cambios' : 'Agendar cita'}
            </Boton>
          </div>
        </>
      }
    >
      {cargando ? (
        <div className="eco-esqueleto" aria-busy="true">
          <i />
          <i />
          <i />
        </div>
      ) : (
        <div className="flex min-w-0 flex-col gap-6 lg:grid lg:grid-cols-5 lg:items-start">
          <div className="contents lg:col-span-3 lg:flex lg:min-w-0 lg:flex-col lg:gap-6">
            <div className="order-1 min-w-0">
              <Paciente f={f} poner={poner} elegir={elegir} />
            </div>
            <div className="order-3 min-w-0">
              <Estudios f={f} poner={poner} op={op} />
            </div>
            <div className="order-4 min-w-0">
              <Opciones
                f={f}
                poner={poner}
                op={op}
                editar={!!id}
                dur={dur}
                recursos={recursosDe(f, op)}
                regla={regla}
                pide={pide}
                ponerRegla={(r) => {
                  setRegla(r);
                  sucio.current = true;
                }}
              />
            </div>
          </div>
          <aside
            aria-label="Cuándo y resumen"
            className="order-2 flex min-w-0 flex-col gap-4 rounded-2xl bg-muted/50 p-4 lg:sticky lg:top-0 lg:col-span-2"
          >
            <Horario f={f} poner={poner} op={op} dur={dur} excluir={id} />
            <Resumen f={f} op={op} dur={dur} />
          </aside>
        </div>
      )}
    </Modal>
  );
}
