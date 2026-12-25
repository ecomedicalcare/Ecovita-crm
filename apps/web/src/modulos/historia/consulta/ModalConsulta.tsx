import { useCallback, useEffect, useRef, useState } from 'react';
import type { ExpedienteHc, OpcionesHc } from '@ecovita/shared';
import { Boton, Icono, Modal, Segmentado, confirmar, toast } from '@/kit';
import { citasPaciente, consulta, enviar, type CitaPaciente } from '../api';
import { Insignia } from '@/components/ecognia/Insignias';
import { ErrorApi } from '@/lib/api';
import { cn } from '@/lib/utils';
import { PIE_DER } from '../clases';
import { Avatar, ahoraLocal, errorDe, nombreDe, sevI, sexoTxt } from '../util';
import { cuerpo, formDe, formVacio, type FormConsulta, type Poner } from './estado';
import { Paso1, Paso2 } from './Pasos';
import { Paso3 } from './Paso3';
import { Referencia } from './Referencia';

/**
 * Consulta en 3 pasos: motivo y signos · examen y diagnóstico · plan y receta, con la consulta anterior al
 * lado. Autoguardado cada N s (Configuraciones), Ctrl+S borrador, Ctrl+Enter cerrar; al salir con cambios pregunta.
 */
export interface PedidoConsulta { id?: number; cita?: number | null }
export interface Cerrada { id: number; cita: { id: number; estado: string } | null; msg: string; agendar: string | null }
interface Props { pedido: PedidoConsulta | null; d: ExpedienteHc; op: OpcionesHc; onCerrar: () => void; alCerrar: (r: Cerrada) => void }
type Guardado = [string, string];
/** Color del aviso de guardado según su ícono: guardado en verde, cambios pendientes en ámbar, error en rojo. */
const ESTADO_GUARDADO: Record<string, string> = { 'cloud-check': 'text-ok-texto', 'cloud-alert': 'text-aviso-texto', 'cloud-off': 'text-destructive-texto' };

export function ModalConsulta({ pedido, d, op, onCerrar, alCerrar }: Props) {
  const [f, setF] = useState<FormConsulta>(formVacio);
  const [paso, setPaso] = useState(1);
  const [id, setId] = useState<number | null>(null);
  const [citas, setCitas] = useState<CitaPaciente[]>([]);
  const [err, setErr] = useState({ motivo: false, dx: false });
  const [g, setG] = useState<Guardado>(['Sin guardar', 'cloud']);
  const [ocupado, setOcupado] = useState(false);
  const sucio = useRef(false);
  // Versión del último guardado: si otra pestaña o el Consultorio guardan después, la API responde 409 en vez de pisarlo
  const version = useRef('');
  const fRef = useRef(f);
  fRef.current = f;
  const prev = d.consultas.find((c) => c.estado === 'cerrada' && c.id !== id) ?? null;

  const poner: Poner = useCallback((k, v) => {
    setF((a) => ({ ...a, [k]: typeof v === 'function' ? (v as (x: unknown) => unknown)(a[k]) : v }));
    sucio.current = true;
    setG(['Cambios sin guardar', 'cloud-alert']);
    if (k === 'motivo') setErr((e) => ({ ...e, motivo: false }));
    if (k === 'dx' || k === 'cie') setErr((e) => ({ ...e, dx: false }));
  }, []);

  // Abrir: formulario base (o el borrador), citas cercanas y unidad de peso preferida
  useEffect(() => {
    if (!pedido) return;
    let vivo = true;
    const cerradas = d.consultas.filter((c) => c.estado === 'cerrada').length;
    const base = formVacio({ fecha: ahoraLocal(), medico_id: op.medico ? String(op.medico.id) : '', tipo: cerradas ? (pedido.cita ? 'control' : 'seguimiento') : 'primera',
      cita_id: pedido.cita ? String(pedido.cita) : '' });
    setF(base); setPaso(1); setId(pedido.id ?? null); setErr({ motivo: false, dx: false }); sucio.current = false;
    setG(pedido.id ? ['Borrador guardado', 'cloud-check'] : ['Sin guardar', 'cloud']);
    void (async () => {
      let x = base;
      if (pedido.id) {
        try { const dc = await consulta(pedido.id); version.current = dc.version; x = formDe(dc.consulta, base); } catch (e) { toast('error', errorDe(e)); onCerrar(); return; }
      }
      if (op.opc.peso_unidad === 'lb') x = { ...x, pesoU: 'lb', sv: { ...x.sv, peso: x.sv.peso ? (Number(x.sv.peso) / 0.45359237).toFixed(1) : '' } };
      const cs = await citasPaciente(d.paciente.id).catch(() => [] as CitaPaciente[]);
      if (!vivo) return;
      const ls = cs.filter((c) => !c.consulta_id || c.consulta_id === pedido.id || c.id === pedido.cita);
      const auto = x.cita_id || String(ls.find((c) => !c.consulta_id && c.fecha.slice(0, 10) === op.hoy)?.id ?? '');
      setCitas(ls);
      setF({ ...x, cita_id: ls.some((c) => String(c.id) === auto) ? auto : '' });
    })();
    return () => { vivo = false; };
  }, [pedido]); // eslint-disable-line react-hooks/exhaustive-deps

  const guardar = useCallback(async (cerrar: boolean, silencioso = false): Promise<boolean> => {
    if (ocupado) return false;
    const x = fRef.current;
    if (cerrar) {
      const e = { motivo: !x.motivo.trim(), dx: op.opc.requiere_dx && !x.dx.trim() && !x.cie.trim() };
      setErr(e);
      if (e.motivo) setPaso(1); else if (e.dx) setPaso(2);
      if (!x.medico_id) { toast('warn', 'Elige el médico que firma la consulta.'); setPaso(1); return false; }
      if (e.motivo || e.dx) { toast('warn', 'Faltan datos obligatorios para cerrar la consulta.'); return false; }
      const med = op.medicos.find((m) => String(m.id) === x.medico_id);
      if (!(await confirmar({ title: '¿Cerrar la consulta?', icon: 'question', confirmButtonText: 'Cerrar consulta',
        html: `Queda firmada a nombre de <b>${med ? nombreDe(med).replace(/[<>&]/g, '') : ''}</b> y ya no se podrá editar (solo agregar adendas).` })).isConfirmed) return false;
    }
    setOcupado(true);
    setG(['Guardando…', 'loader']);
    try {
      const r = await enviar<{ ok: true; id: number; avisos: string[]; cita: Cerrada['cita']; msg: string; version: string }>('consulta_guardar', { ...cuerpo(x, d.hc.id, id, cerrar), version: version.current });
      setId(r.id);
      version.current = r.version;
      if (fRef.current === x) sucio.current = false;
      r.avisos.forEach((a) => toast('warn', a));
      if (!cerrar) {
        setG([`Borrador guardado · ${new Date().toLocaleTimeString('es-DO', { hour: 'numeric', minute: '2-digit' })}`, 'cloud-check']);
        if (!silencioso) toast('ok', 'Borrador guardado. Puedes cerrarlo cuando termines.');
        return true;
      }
      sucio.current = false;
      onCerrar();
      alCerrar({ id: r.id, cita: r.cita, msg: r.msg, agendar: x.agendar && x.prox ? x.prox : null });
      return true;
    } catch (e) {
      if (e instanceof ErrorApi && e.codigo === 'cambio_ajeno') {
        setG(['Cambió en otra pestaña: pulsa Guardar', 'cloud-off']);
        if (silencioso) return false;
        const r = await confirmar({ title: 'Esta consulta cambió en otra pestaña', icon: 'warning', confirmButtonText: 'Quedarme con la mía', cancelButtonText: 'Cerrar sin guardar',
          text: 'Se guardó desde otra pestaña u otro equipo mientras la escribías aquí. Solo puede quedar una.' });
        if (r.isConfirmed) version.current = ''; else { sucio.current = false; onCerrar(); }
        return false;
      }
      setG(['No se pudo guardar', 'cloud-off']);
      if (!silencioso) toast('error', errorDe(e));
      return false;
    } finally { setOcupado(false); }
  }, [ocupado, id, d.hc.id, op, onCerrar, alCerrar]);

  // Autoguardado y atajos de teclado
  useEffect(() => {
    if (!pedido) return;
    const t = window.setInterval(() => {
      const x = fRef.current;
      if (sucio.current && (x.motivo.trim() || x.dx.trim())) void guardar(false, true);
    }, op.opc.autosave_seg * 1000);
    const k = (e: KeyboardEvent) => {
      // Solo si no hay otra ventana encima de la consulta (una confirmación, el modal de una alergia)
      if (document.querySelectorAll('.ck-modal-ov').length > 1 || !(e.ctrlKey || e.metaKey)) return;
      if (e.key.toLowerCase() === 's') { e.preventDefault(); void guardar(false); }
      if (e.key === 'Enter') { e.preventDefault(); void guardar(true); }
    };
    document.addEventListener('keydown', k);
    return () => { window.clearInterval(t); document.removeEventListener('keydown', k); };
  }, [pedido, guardar, op.opc.autosave_seg]);

  const antesDeCerrar = async () => {
    if (!sucio.current) return true;
    const r = await confirmar({ title: '¿Salir de la consulta?', text: 'Hay cambios sin guardar.', icon: 'question', showDenyButton: true,
      confirmButtonText: 'Guardar borrador y salir', denyButtonText: 'Salir sin guardar', cancelButtonText: 'Seguir editando' });
    if (r.isConfirmed) return (await guardar(false, true)) && !sucio.current;
    return r.isDenied;
  };
  const descartar = async () => {
    if (!id || !(await confirmar({ title: '¿Descartar el borrador?', text: 'Se quitará del expediente.', icon: 'warning', confirmButtonText: 'Descartar' })).isConfirmed) return;
    try { await enviar('consulta_eliminar', { id }); sucio.current = false; onCerrar(); toast('ok', 'Borrador descartado.'); } catch (e) { toast('error', errorDe(e)); }
  };

  const p = d.paciente;
  const bloqueado = !!op.medico && !op.perm.admin;
  return (
    <Modal abierto={!!pedido} onCerrar={onCerrar} antesDeCerrar={antesDeCerrar} tamano="xl"
      titulo={<span className="inline-flex items-center gap-2"><Avatar p={p} chico /> {id ? 'Continuar consulta' : 'Nueva consulta'}</span>}
      subtitulo={<>{nombreDe(p)} · {[p.edad, sexoTxt(p.sexo), d.hc.numero_expediente].filter(Boolean).join(' · ')}
        {d.alergias.length > 0 && <span className="ml-2 inline-flex flex-wrap gap-1 align-middle">{d.alergias.slice(0, 3).map((a) => <Insignia key={a.id} color={sevI(a.severidad).c} icono="shield-alert">{a.agente}</Insignia>)}
          {d.alergias.length > 3 && <Insignia>+{d.alergias.length - 3}</Insignia>}</span>}</>}
      pie={<>
        <span role="status" className={cn('inline-flex items-center gap-1.5 text-xs font-semibold [&>svg]:size-3.5', ESTADO_GUARDADO[g[1]] ?? 'text-muted-foreground')}>
          <Icono n={g[1]} className={g[1] === 'loader' ? 'animable:animate-hc-gira' : ''} /> <span>{g[0]}</span></span>
        <div className={PIE_DER}>
          {id && <Boton variante="danger-ghost" icono="trash-2" onClick={() => void descartar()}>Descartar borrador</Boton>}
          {paso > 1 && <Boton icono="arrow-left" onClick={() => setPaso(paso - 1)}>Anterior</Boton>}
          <Boton variante="soft" icono="save" disabled={ocupado} onClick={() => void guardar(false)}>Guardar borrador</Boton>
          {paso < 3 && <Boton onClick={() => setPaso(paso + 1)}>Siguiente <Icono n="arrow-right" /></Boton>}
          <Boton variante="primary" icono="lock" disabled={ocupado} onClick={() => void guardar(true)}>Cerrar consulta</Boton>
        </div>
      </>}>
      <div className="flex flex-col gap-4">
        <div className="min-w-0">
          <Segmentado valor={String(paso)} onCambiar={(v) => setPaso(Number(v))} opciones={[
            { valor: '1', titulo: '1 · Motivo y signos', detalle: 'Anamnesis y signos vitales', icono: 'message-square-heart', insignia: err.motivo ? '!' : undefined },
            { valor: '2', titulo: '2 · Examen y diagnóstico', detalle: 'Exploración y CIE-10', icono: 'scan-heart', insignia: err.dx ? '!' : undefined },
            { valor: '3', titulo: '3 · Plan y receta', detalle: 'Tratamiento y próximo control', icono: 'clipboard-pen-line', insignia: f.meds.length || undefined },
          ]} />
        </div>
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-hc-resumen">
          <div className="min-w-0">
            <div className="animable:animate-pac-entra" key={paso}>
              {paso === 1 && <Paso1 f={f} poner={poner} err={err} op={op} citas={citas} bloqueado={bloqueado} prev={prev} />}
              {paso === 2 && <Paso2 f={f} poner={poner} err={err} d={d} />}
              {paso === 3 && <Paso3 f={f} poner={poner} d={d} op={op} />}
            </div>
          </div>
          <Referencia d={d} p={prev} />
        </div>
      </div>
    </Modal>
  );
}
