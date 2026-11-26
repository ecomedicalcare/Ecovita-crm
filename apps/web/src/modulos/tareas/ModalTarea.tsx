import { useEffect, useState } from 'react';
import { CATEGORIAS_TAREA, NOMBRES_CATEGORIA, type Tarea } from '@ecovita/shared';
import { Alternar, Autocompletar, Boton, BotonIcono, Interruptor, Modal, confirmar, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_USUARIOS, enviar, pacientes, usuarios, type PacienteBusca } from './api';
import '@/kit/estilos/modulos/tareas.css';

/**
 * Nueva tarea / editar tarea (modal de agenda-tareas.js): título, fecha, hora (o sin hora) y duración, prioridad,
 * categoría, repetición, asignar a alguien o «para todo el equipo», paciente vinculado y notas. Ctrl+Enter guarda.
 */
export interface PedidoTarea { tarea?: Tarea; fecha?: string; hora?: string | null; duracion?: number; titulo?: string }
const vacio = (p: PedidoTarea) => ({
  titulo: p.tarea?.titulo ?? p.titulo ?? '', fecha: p.tarea?.fecha ?? p.fecha ?? '', hora: p.tarea?.hora ?? p.hora ?? '', duracion: String(p.tarea?.duracion ?? p.duracion ?? 30),
  prioridad: p.tarea?.prioridad ?? 'normal', categoria: p.tarea?.categoria ?? 'general', repetir: p.tarea?.repetir ?? 'no', compartida: p.tarea?.compartida ?? false,
  asignado_a: p.tarea?.asignado_a ?? 0, paciente_id: p.tarea?.paciente_id ?? 0, paciente: p.tarea?.paciente ?? '', descripcion: p.tarea?.descripcion ?? '',
});
interface Props { pedido: PedidoTarea | null; onCerrar: () => void }

export function ModalTarea({ pedido, onCerrar }: Props) {
  const [f, setF] = useState(() => vacio({}));
  const [ocupado, setOcupado] = useState(false);
  const us = useConsulta(CLAVE_USUARIOS, usuarios, { activa: !!pedido, frescoMs: 300_000 });
  useEffect(() => { if (pedido) setF(vacio(pedido)); }, [pedido]);
  const t = pedido?.tarea, edita = !!t, puede = !t || t.puede_editar;
  const poner = <K extends keyof ReturnType<typeof vacio>>(k: K, v: ReturnType<typeof vacio>[K]) => setF((a) => ({ ...a, [k]: v }));

  const guardar = async () => {
    if (ocupado || !puede) return;
    if (!f.titulo.trim()) return toast('warn', 'Escribe un título para la tarea.');
    if (!f.fecha) return toast('warn', 'Elige la fecha.');
    setOcupado(true);
    try {
      const r = await enviar('guardar', { ...f, id: t?.id, hora: f.hora || null, duracion: Number(f.duracion) || 30, asignado_a: f.asignado_a || null, paciente_id: f.paciente_id || null });
      toast('ok', r.msg); onCerrar();
    } catch (e) { toast('error', e instanceof Error ? e.message : 'No se pudo guardar.'); } finally { setOcupado(false); }
  };
  const completar = async () => { try { const r = await enviar('completar', { id: t!.id, completada: !t!.completada }); toast('ok', r.msg); onCerrar(); } catch (e) { toast('error', (e as Error).message); } };
  const papelera = async () => {
    if (!(await confirmar({ title: '¿Mandar la tarea a la papelera?', icon: 'warning', confirmButtonText: 'Mandar a la papelera', confirmButtonColor: '#dc2626', text: t!.titulo })).isConfirmed) return;
    try {
      const r = await enviar('eliminar', { id: t!.id }); onCerrar();
      toast('ok', r.msg, { ms: 9000, accion: { txt: 'Deshacer', fn: () => void enviar('restaurar', { id: t!.id }).then((x) => toast('ok', x.msg)).catch((e: Error) => toast('error', `No se pudo deshacer: ${e.message}`)) } });
    } catch (e) { toast('error', (e as Error).message); }
  };
  useEffect(() => {
    if (!pedido) return;
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); void guardar(); } };
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  });

  return (
    <Modal abierto={!!pedido} onCerrar={onCerrar} icono={edita ? 'list-checks' : 'list-plus'} titulo={edita ? 'Tarea' : 'Nueva tarea'}
      subtitulo={t ? `${t.creador_nombre ? `Creada por ${t.creador_nombre}` : ''}${t.completada ? ` · completada${t.completada_por_nombre ? ` por ${t.completada_por_nombre}` : ''}` : ''}` : 'Fecha, hora y quién la hace'}
      onSubmit={(e) => { e.preventDefault(); void guardar(); }}
      pie={<>
        {t && <div className="tar-modal__izq">
          {t.puede_completar && <Boton variante={t.completada ? 'ghost' : 'soft'} icono={t.completada ? 'rotate-ccw' : 'check'} onClick={() => void completar()}>{t.completada ? 'Reabrir' : 'Completar'}</Boton>}
          {t.puede_editar && <BotonIcono icono="trash-2" etiqueta="Mandar a la papelera" onClick={() => void papelera()} />}
        </div>}
        <div className="ck-modal__foot-r"><Boton onClick={onCerrar}>{puede ? 'Cancelar' : 'Cerrar'}</Boton>
          {puede && <Boton variante="primary" icono="check" ocupado={ocupado} onClick={() => void guardar()}>{edita ? 'Guardar cambios' : 'Crear tarea'}</Boton>}</div>
      </>}>
      <fieldset className="tar-form" disabled={!puede}>
        <input className="ck-input tar-form__titulo" placeholder="¿Qué hay que hacer?" aria-label="Título" maxLength={200} autoFocus value={f.titulo} onChange={(e) => poner('titulo', e.target.value)} />
        <div className="ck-grid ck-grid--3">
          <label className="ck-field"><span className="ck-label">Fecha</span><input type="date" className="ck-input" value={f.fecha} onChange={(e) => poner('fecha', e.target.value)} /></label>
          <label className="ck-field"><span className="ck-label">Hora (opcional)</span><input type="time" step={300} className="ck-input" value={f.hora} onChange={(e) => poner('hora', e.target.value)} /></label>
          <label className="ck-field"><span className="ck-label">Duración</span>
            <select className="ck-select" value={f.duracion} onChange={(e) => poner('duracion', e.target.value)}>
              {[15, 30, 45, 60, 90, 120, 180, 240].map((m) => <option key={m} value={m}>{m < 60 ? `${m} min` : `${m / 60} h`}</option>)}
              {![15, 30, 45, 60, 90, 120, 180, 240].includes(Number(f.duracion)) && <option value={f.duracion}>{f.duracion} min</option>}</select></label>
        </div>
        <Alternar etiqueta="Prioridad" valor={f.prioridad} onCambiar={(v) => poner('prioridad', v as typeof f.prioridad)}
          opciones={[{ valor: 'baja', etiqueta: 'Baja' }, { valor: 'normal', etiqueta: 'Normal' }, { valor: 'alta', etiqueta: 'Alta' }]} />
        <div className="tar-form__cats" role="radiogroup" aria-label="Categoría">
          {CATEGORIAS_TAREA.map((c, i) => <button key={c} type="button" role="radio" aria-checked={f.categoria === c} className={`ep-chip ep-c${i}`} aria-pressed={f.categoria === c} onClick={() => poner('categoria', c)}><i />{NOMBRES_CATEGORIA[c]}</button>)}
        </div>
        <div className="ck-grid ck-grid--3">
          <label className="ck-field"><span className="ck-label">Repetir</span>
            <select className="ck-select" value={f.repetir} onChange={(e) => poner('repetir', e.target.value as typeof f.repetir)}>
              <option value="no">No se repite</option><option value="diaria">Cada día</option><option value="semanal">Cada semana</option><option value="mensual">Cada mes</option></select></label>
          <label className="ck-field"><span className="ck-label">Asignar a</span>
            <select className="ck-select" value={f.asignado_a} onChange={(e) => poner('asignado_a', Number(e.target.value))}>
              <option value={0}>Nadie en particular</option>{us.datos?.map((u) => <option key={u.id} value={u.id}>{u.nombre}{u.yo ? ' (yo)' : ''}</option>)}</select></label>
          <label className="ck-field"><span className="ck-label">Paciente</span>
            {f.paciente_id ? <span className="tar-form__pac">{f.paciente}<BotonIcono icono="x" etiqueta="Quitar paciente" onClick={() => { poner('paciente_id', 0); poner('paciente', ''); }} /></span>
              : <Autocompletar<PacienteBusca> className="ck-input" placeholder="Buscar paciente…" aria-label="Buscar paciente" buscar={pacientes}
                  pintar={(p) => <div className="ck-ac__t"><b>{p.nombre}</b><small>{[p.codigo, p.telefono].filter(Boolean).join(' · ')}</small></div>}
                  elegir={(p) => { if (p) { poner('paciente_id', p.id); poner('paciente', p.nombre); } }} />}</label>
        </div>
        <Interruptor etiqueta="Para todo el equipo (la ven y la pueden completar todos)" checked={f.compartida} onChange={(e) => poner('compartida', e.target.checked)} />
        <textarea className="ck-textarea" rows={3} maxLength={4000} placeholder="Notas (opcional)" aria-label="Notas" value={f.descripcion} onChange={(e) => poner('descripcion', e.target.value)} />
        {!puede && <p className="ck-hint">Solo quien creó la tarea (o el superadmin) puede editarla.</p>}
      </fieldset>
    </Modal>
  );
}
