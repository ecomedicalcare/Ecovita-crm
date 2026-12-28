import { useEffect, useState } from 'react';
import { CATEGORIAS_TAREA, NOMBRES_CATEGORIA, tareaSchema, type Tarea } from '@ecovita/shared';
import { Alternar, Apilado, Autocompletar, Boton, BotonIcono, CampoControl, Fecha, Hora, Interruptor, Modal, confirmar, toast, useCambios, useErrores } from '@/kit';
import { Campo, CampoArea, Seleccion } from '@/components/ecognia/Campos';
import { Aviso } from '@/components/ecognia/Bloques';
import { cn } from '@/lib/utils';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_USUARIOS, enviar, pacientes, usuarios, type PacienteBusca } from './api';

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
const DURACIONES = [15, 30, 45, 60, 90, 120, 180, 240];
const REJILLA = 'grid gap-4 sm:grid-cols-3';
/** Categoría elegible: pastilla con el punto de su color (relleno suave cuando está elegida); foco visible (ACC-006). */
const chipCat = (elegida: boolean) => cn('color-cat inline-flex min-h-8 items-center gap-2 rounded-full px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95 pointer-coarse:min-h-12',
  elegida ? 'bg-cat/15 text-foreground' : 'bg-foreground/6 text-muted-foreground hover:bg-primary/9');
const puntoCat = (elegida: boolean) => cn('size-2.5 rounded-full', elegida ? 'bg-cat' : 'ring-2 ring-muted-foreground/70 ring-inset');

export function ModalTarea({ pedido, onCerrar }: Props) {
  const [f, setF] = useState(() => vacio({}));
  const [ocupado, setOcupado] = useState(false);
  const us = useConsulta(CLAVE_USUARIOS, usuarios, { activa: !!pedido, frescoMs: 300_000 });
  useEffect(() => { if (pedido) setF(vacio(pedido)); }, [pedido]);
  const t = pedido?.tarea, edita = !!t, puede = !t || t.puede_editar;
  const poner = <K extends keyof ReturnType<typeof vacio>>(k: K, v: ReturnType<typeof vacio>[K]) => setF((a) => ({ ...a, [k]: v }));

  // M3: la regla de shared (tareaSchema), con el error bajo cada campo; al cerrar con cambios pregunta antes
  const e = useErrores(() => tareaSchema.safeParse({ ...f, id: t?.id, hora: f.hora || null, duracion: Number(f.duracion) || 30,
    asignado_a: f.asignado_a || null, paciente_id: f.paciente_id || null }));
  const cambios = useCambios(f, !!pedido, pedido);
  // ACC-006 (28-dic-2026): las categorías son un radiogroup de verdad: un solo Tab y las flechas cambian (como Alternar)
  const teclasCat = (ev: React.KeyboardEvent<HTMLDivElement>) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
    if (!d) return;
    ev.preventDefault();
    const n = CATEGORIAS_TAREA.length, j = (CATEGORIAS_TAREA.indexOf(f.categoria as never) + d + n) % n;
    poner('categoria', CATEGORIAS_TAREA[j]!);
    ev.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[j]?.focus();
  };
  useEffect(() => { if (pedido) e.limpiar(); }, [pedido]); // eslint-disable-line react-hooks/exhaustive-deps
  const guardar = async () => {
    if (ocupado || !puede) return;
    const d = e.validar();
    if (!d) return;
    setOcupado(true);
    try {
      const r = await enviar('guardar', { ...d, paciente: f.paciente });
      toast('ok', r.msg); onCerrar();
    } catch (x) { toast('error', x instanceof Error ? x.message : 'No se pudo guardar la tarea. Revisa tu conexión y vuelve a intentarlo.'); } finally { setOcupado(false); }
  };
  const completar = async () => { try { const r = await enviar('completar', { id: t!.id, completada: !t!.completada }); toast('ok', r.msg); onCerrar(); } catch (e) { toast('error', (e as Error).message); } };
  const papelera = async () => {
    if (!(await confirmar({ title: '¿Mandar la tarea a la papelera?', icon: 'warning', confirmButtonText: 'Mandar a la papelera', confirmButtonColor: 'danger', text: t!.titulo })).isConfirmed) return;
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

  const sinPermiso = 'Solo quien creó la tarea, o quien administra el sistema, puede editarla.';
  return (
    <Modal abierto={!!pedido} onCerrar={onCerrar} antesDeCerrar={cambios.preguntar} icono={edita ? 'list-checks' : 'plus'} titulo={edita ? 'Tarea' : 'Nueva tarea'}
      subtitulo={t ? `${t.creador_nombre ? `Creada por ${t.creador_nombre}` : ''}${t.completada ? ` · completada${t.completada_por_nombre ? ` por ${t.completada_por_nombre}` : ''}` : ''}` : 'Fecha, hora y quién la hace'}
      pie={<>
        {t && <div className="mr-auto flex items-center gap-2">
          {t.puede_completar && <Boton variante={t.completada ? 'ghost' : 'soft'} icono={t.completada ? 'rotate-ccw' : 'check'} onClick={() => void completar()}>{t.completada ? 'Reabrir tarea' : 'Marcar hecha'}</Boton>}
          {t.puede_editar && <BotonIcono icono="trash-2" etiqueta="Mandar a la papelera" onClick={() => void papelera()} />}
        </div>}
        <Boton onClick={cambios.cerrarCon(onCerrar)}>Cerrar</Boton>
        {puede && <Boton variante="primary" icono="check" ocupado={ocupado} onClick={() => void guardar()}>{edita ? 'Guardar cambios' : 'Crear tarea'}</Boton>}
      </>}>
      <Apilado como="form" noValidate onSubmit={(x) => { x.preventDefault(); void guardar(); }}>
        <fieldset className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0" disabled={!puede}>
          <CampoControl etiqueta="Qué hay que hacer *" {...e.para('titulo')}>
            <Campo claseEntrada="text-base font-semibold" placeholder="Ej.: llamar para confirmar la cita" maxLength={200} autoFocus value={f.titulo} onChange={(x) => poner('titulo', x.target.value)} />
          </CampoControl>
          <div className={REJILLA}>
            <CampoControl etiqueta="Fecha *" {...e.para('fecha')}><Fecha valor={f.fecha} onCambiar={(v) => poner('fecha', v)} /></CampoControl>
            <CampoControl etiqueta="Hora (opcional)" ayuda={f.hora ? undefined : 'Sin hora: va a la franja «Sin hora».'} {...e.para('hora')}>
              <div className="flex items-center gap-1"><Hora valor={f.hora} onCambiar={(v) => poner('hora', v)} placeholder="Sin hora" />
                {f.hora && <BotonIcono icono="x" etiqueta="Quitar la hora" onClick={() => poner('hora', '')} />}</div>
            </CampoControl>
            <CampoControl etiqueta="Duración" {...e.para('duracion')}>
              <Seleccion valor={f.duracion} onCambiar={(v) => poner('duracion', v)} opciones={[
                ...DURACIONES.map((m) => ({ valor: String(m), etiqueta: m < 60 ? `${m} min` : `${m / 60} h` })),
                ...(!DURACIONES.includes(Number(f.duracion)) ? [{ valor: f.duracion, etiqueta: `${f.duracion} min` }] : [])]} />
            </CampoControl>
          </div>
          <CampoControl etiqueta="Prioridad">
            <Alternar className="self-start" etiqueta="Prioridad" valor={f.prioridad} onCambiar={(v) => poner('prioridad', v as typeof f.prioridad)}
              opciones={[{ valor: 'baja', etiqueta: 'Baja' }, { valor: 'normal', etiqueta: 'Normal' }, { valor: 'alta', etiqueta: 'Alta' }]} />
          </CampoControl>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Categoría" onKeyDown={teclasCat}>
            {CATEGORIAS_TAREA.map((c) => <button key={c} type="button" role="radio" data-cat={c} aria-checked={f.categoria === c} tabIndex={f.categoria === c ? 0 : -1} className={chipCat(f.categoria === c)} onClick={() => poner('categoria', c)}><i className={puntoCat(f.categoria === c)} />{NOMBRES_CATEGORIA[c]}</button>)}
          </div>
          <div className={REJILLA}>
            <CampoControl etiqueta="Repetir">
              <Seleccion valor={f.repetir} onCambiar={(v) => poner('repetir', v as typeof f.repetir)} opciones={[
                { valor: 'no', etiqueta: 'No se repite' }, { valor: 'diaria', etiqueta: 'Cada día' }, { valor: 'semanal', etiqueta: 'Cada semana' }, { valor: 'mensual', etiqueta: 'Cada mes' }]} />
            </CampoControl>
            <CampoControl etiqueta="Asignar a">
              <Seleccion valor={String(f.asignado_a)} onCambiar={(v) => poner('asignado_a', Number(v))} opciones={[
                { valor: '0', etiqueta: 'Nadie en particular' }, ...(us.datos ?? []).map((u) => ({ valor: String(u.id), etiqueta: `${u.nombre}${u.yo ? ' (yo)' : ''}` }))]} />
            </CampoControl>
            <CampoControl etiqueta="Paciente">
              {f.paciente_id ? <span className="flex min-h-10 items-center justify-between gap-2 rounded-md bg-primary/10 py-0 pr-1.5 pl-3 text-sm font-semibold">{f.paciente}<BotonIcono icono="x" etiqueta="Quitar paciente" onClick={() => { poner('paciente_id', 0); poner('paciente', ''); }} /></span>
                : <Autocompletar<PacienteBusca> placeholder="Buscar paciente…" aria-label="Buscar paciente" buscar={pacientes}
                    pintar={(p) => <span className="flex min-w-0 flex-col"><b className="truncate">{p.nombre}</b><small className="truncate text-xs text-muted-foreground">{[p.codigo, p.telefono].filter(Boolean).join(' · ')}</small></span>}
                    elegir={(p) => { if (p) { poner('paciente_id', p.id); poner('paciente', p.nombre); } }} />}
            </CampoControl>
          </div>
          <Interruptor etiqueta="Para todo el equipo (la ven y la pueden completar todos)" checked={f.compartida} onChange={(x) => poner('compartida', x.target.checked)} />
          <CampoArea etiqueta="Notas (opcional)" rows={3} maxLength={4000} value={f.descripcion} onChange={(x) => poner('descripcion', x.target.value)} />
        </fieldset>
        {!puede && <Aviso tono="info">{sinPermiso}</Aviso>}
      </Apilado>
    </Modal>
  );
}
