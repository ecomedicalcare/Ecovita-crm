import { Cargando, FalloLinea } from '@/kit';
import { FORM } from './clases';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { citaSchema, type OpcionesAgenda } from '@ecovita/shared';
import { Boton, Icono, Modal, Panel, confirmar, preguntarDescartar, toast, useErrores } from '@/kit';
import { cn } from '@/lib/utils';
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
  /** Quién agenda: la cita que se abre desde Conversaciones cuenta en ese canal. */
  canal?: 'conversaciones';
}
interface Props {
  pedido: PedidoCita | null;
  op: OpcionesAgenda;
  onCerrar: () => void;
  alGuardar: (id: number) => void;
  /** En un panel al lado, para no perder de vista la conversación (ronda 3 de la IA). */
  lateral?: boolean;
}

export function ModalCita({ pedido, op, onCerrar, alGuardar, lateral }: Props) {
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
    errores.limpiar();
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
  const errores = useErrores(() => citaSchema.safeParse(f));
  const dur = duracion(f, op.estudios, op.duracion, op.extraPorEstudio);
  const pide = useSeguroAuto(f, poner);

  const guardar = async (forzar = false) => {
    if (ocupado) return;
    // Cada error bajo su campo con la regla de shared (FRM-001); el foco va al primero
    if (!errores.validar()) return;
    setOcupado(true);
    try {
      const r = await enviar<RespGuardar>('guardar', {
        ...f,
        id: id || undefined,
        forzar,
        uuid: id ? undefined : clave.current,
        repetir: id ? undefined : (regla ?? undefined),
        canal: id ? undefined : pedido?.canal,
        estudios: f.estudios
          .filter((e) => e.estudio.trim())
          .map((e) => ({ ...e, costo: Number(e.costo) || 0, cobertura: f.ars_id ? Number(e.cobertura) || 0 : 0 })),
        duracion_manual: Number(f.duracion_manual) || null,
      });
      if (!r.ok) {
        // ag-1a / A5: agendar de todos modos (sobrecupo, fuera de horario o feriado) solo con el permiso «Agendar sobrecupo»
        if (!op.perm.sobrecupo) {
          toast('warn', `${r.msg} Elige otro horario o usa «Primer horario libre».`);
          setOcupado(false);
          return;
        }
        const x = await confirmar({
          title: 'Ese horario no está libre',
          icon: 'warning',
          confirmButtonText: 'Agendar de todos modos',
          cancelButtonText: 'Elegir otra hora',
          html: `${r.msg.replace(/[<>&]/g, '')}<br><small>Puedes buscar el «Primer horario libre» o agendar igual (por ejemplo, un sobrecupo).</small>`,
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
      toast('error', e instanceof Error ? e.message : 'No se pudo guardar la cita. Revisa tu conexión y vuelve a intentarlo.');
    } finally {
      setOcupado(false);
    }
  };
  useEffect(() => {
    if (!pedido) return;
    const k = (e: KeyboardEvent) => {
      // Al lado del chat, el atajo es de donde se está escribiendo: enviar un mensaje no guarda la cita
      if (e.defaultPrevented || (lateral && !(e.target as HTMLElement).closest('.ck-drawer'))) return;
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        void guardar();
      }
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }); // se re-suscribe con el formulario actual

  const antesDeCerrar = async () => !sucio.current || (await preguntarDescartar('Se perderán los cambios de la cita.'));
  const titulo = id ? 'Editar cita' : 'Nueva cita';
  const subtitulo = f.fecha && f.hora ? `${diaLargo(f.fecha)} · ${h12(f.hora)}` : 'Paciente, cuándo y qué estudios';
  const pie = (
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
      <div className="ml-auto flex flex-wrap items-center gap-2">
        <Boton onClick={() => void antesDeCerrar().then((ok) => ok && onCerrar())}>Cerrar</Boton>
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
  );
  const cuerpo = cargando ? (
    <Cargando />
  ) : (
    <div className={cn('flex min-w-0 flex-col gap-6', !lateral && 'lg:grid lg:grid-cols-5 lg:items-start')}>
      <div className={cn('contents', !lateral && 'lg:col-span-3 lg:flex lg:min-w-0 lg:flex-col lg:gap-6')}>
        <div className="order-1 min-w-0">
          <Paciente lateral={lateral} f={f} poner={poner} elegir={elegir} para={errores.para} />
        </div>
        <div className="order-3 min-w-0">
          <Estudios f={f} poner={poner} op={op} para={errores.para} />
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
        className={cn('order-2 flex min-w-0 flex-col gap-4 rounded-2xl bg-muted/50 p-4', !lateral && 'lg:sticky lg:top-0 lg:col-span-2')}
      >
        <Horario f={f} poner={poner} op={op} dur={dur} excluir={id} para={errores.para} />
        <Resumen f={f} op={op} dur={dur} />
      </aside>
    </div>
  );
  const alEnviar = (e: FormEvent) => {
    e.preventDefault();
    void guardar();
  };
  if (lateral)
    return (
      <Panel junto abierto={!!pedido} onCerrar={onCerrar} antesDeCerrar={antesDeCerrar} iconoAntetitulo="calendar-plus" antetitulo={titulo} nombre={[f.nombre, f.apellido].filter(Boolean).join(' ') || 'Paciente'} meta={subtitulo} pie={pie}>
        <form data-sin-cajas noValidate onSubmit={alEnviar}>{cuerpo}</form>
      </Panel>
    );
  return (
    <Modal abierto={!!pedido} onCerrar={onCerrar} antesDeCerrar={antesDeCerrar} tamano="xl" icono={id ? 'calendar-clock' : 'calendar-plus'} titulo={titulo} subtitulo={subtitulo} onSubmit={alEnviar} pie={pie}>
      {cuerpo}
    </Modal>
  );
}
