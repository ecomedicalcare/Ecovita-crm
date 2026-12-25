import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import type { ConsultaConsultorio } from '@ecovita/shared';
import { confirmar, hayCapaAbierta, toast } from '@/kit';
import { useSalirSinGuardar } from '@/components/ecognia/Formulario';
import { cuerpo, formDe, formVacio, type FormConsulta, type Poner } from '../../historia/consulta/estado';
import { enCrm } from '../../historia/api';
import { errorDe, nombreDe } from '../../historia/util';
import type { TonoBarra } from '../../pacs/comun/BarraAcciones';
import { atender, descartar as pedirDescartar, finalizar as pedirFinalizar, guardar as pedirGuardar } from '../api';

/**
 * La consulta que se está escribiendo (con-3): formulario, autoguardado, Ctrl+S y Ctrl+Enter, aviso al salir con cambios,
 * finalizar y descartar. Las reglas (qué es obligatorio, quién puede) las decide la API; aquí se avisa antes de enviar.
 */
export interface Errores { motivo: boolean; dx: boolean; medico: boolean }
const SIN_ERRORES: Errores = { motivo: false, dx: false, medico: false };
/** Lo más largo que guarda la base en cada texto: lo que pase no se escribe, en vez de perderse al guardar. */
const TOPES: Partial<Record<keyof FormConsulta, number>> = { motivo: 5000, ea: 10000, rs: 5000, ex: 10000, plan: 10000, ind: 10000, priv: 5000 };
const ahora = () => new Date().toLocaleTimeString('es-DO', { hour: 'numeric', minute: '2-digit' });

function inicial({ detalle, op }: ConsultaConsultorio): FormConsulta {
  const x = formDe(detalle.consulta, formVacio({ medico_id: op.medico ? String(op.medico.id) : '' }));
  return op.opc.peso_unidad === 'lb' ? { ...x, pesoU: 'lb', sv: { ...x.sv, peso: x.sv.peso ? (Number(x.sv.peso) / 0.45359237).toFixed(1) : '' } } : x;
}

export function useEdicion(d: ConsultaConsultorio) {
  const navegar = useNavigate();
  const { id, historia_clinica_id: hc } = d.detalle.consulta;
  const [f, setF] = useState(() => inicial(d));
  const [err, setErr] = useState(SIN_ERRORES);
  const [estado, setEstado] = useState<{ tono: TonoBarra; txt: string }>({ tono: 'ok', txt: 'Borrador guardado' });
  const [ocupado, setOcupado] = useState(false);
  const [sucio, setSucio] = useState(false);
  const fRef = useRef(f);
  fRef.current = f;
  const enVuelo = useRef<Promise<unknown> | null>(null);
  useSalirSinGuardar(sucio);

  const poner: Poner = useCallback((k, v) => {
    const tope = TOPES[k];
    setF((a) => ({ ...a, [k]: typeof v === 'function' ? (v as (x: unknown) => unknown)(a[k]) : tope && typeof v === 'string' ? v.slice(0, tope) : v }));
    setSucio(true);
    setEstado({ tono: 'warn', txt: 'Cambios sin guardar' });
    if (k === 'motivo') setErr((e) => ({ ...e, motivo: false }));
    if (k === 'dx' || k === 'cie') setErr((e) => ({ ...e, dx: false }));
    if (k === 'medico_id') setErr((e) => ({ ...e, medico: false }));
  }, []);

  /** Una sola petición a la vez: el autoguardado cede el turno; lo que pidió la persona espera a que termine lo que va en camino. */
  const enviar = useCallback(async <T,>(pedir: () => Promise<T>, silencioso = false): Promise<T | null> => {
    if (enVuelo.current && silencioso) return null;
    while (enVuelo.current) await enVuelo.current.catch(() => undefined);
    const va = pedir();
    enVuelo.current = va;
    setOcupado(true);
    setEstado({ tono: 'busy', txt: 'Guardando…' });
    try { return await va; } catch (e) {
      setEstado({ tono: 'danger', txt: 'No se pudo guardar' });
      if (!silencioso) toast('error', errorDe(e));
      return null;
    } finally { enVuelo.current = null; setOcupado(false); }
  }, []);

  const guardar = useCallback(async (silencioso = false) => {
    const x = fRef.current;
    const r = await enviar(() => pedirGuardar(cuerpo(x, hc, id, false)), silencioso);
    if (!r) return;
    if (fRef.current === x) { setSucio(false); setEstado({ tono: 'ok', txt: `Borrador guardado ${ahora()}` }); } else setEstado({ tono: 'warn', txt: 'Cambios sin guardar' });
    if (!silencioso) { r.avisos.forEach((a) => toast('warn', a)); toast('ok', 'Borrador guardado.'); }
  }, [enviar, hc, id]);

  /** Sale sin que el aviso de «cambios sin guardar» pregunte por lo que ya se guardó. */
  const salir = useCallback((ruta: string) => { flushSync(() => setSucio(false)); navegar(ruta); }, [navegar]);

  const finalizar = useCallback(async () => {
    const x = fRef.current;
    const e: Errores = { motivo: !x.motivo.trim(), dx: d.op.opc.requiere_dx && !x.dx.trim() && !x.cie.trim(), medico: !x.medico_id };
    setErr(e);
    const falta = [e.medico && 'el médico que firma', e.motivo && 'el motivo de consulta', e.dx && 'el diagnóstico principal'].filter(Boolean);
    if (falta.length) {
      toast('warn', `Para finalizar falta ${falta.join(' y ')}.`);
      document.getElementById(e.medico ? 'con-medico' : e.motivo ? 'con-motivo' : 'con-dx')?.focus();
      return;
    }
    const med = d.op.medicos.find((m) => String(m.id) === x.medico_id);
    const ok = await confirmar({ title: '¿Finalizar la consulta?', icon: 'question', confirmButtonText: 'Finalizar consulta', cancelButtonText: 'Seguir editando',
      text: `Queda firmada a nombre de ${med ? nombreDe(med) : 'su médico'} y ya no se podrá editar, solo agregarle adendas.` });
    if (!ok.isConfirmed) return;
    const r = await enviar(() => pedirFinalizar(cuerpo(fRef.current, hc, id, true)));
    if (!r) return;
    r.avisos.forEach((a) => toast('warn', a));
    toast(r.cita_aviso ? 'warn' : 'ok', r.cita_aviso ? `${r.msg} ${r.cita_aviso}` : r.msg, r.cita_aviso ? { ms: 9000 } : {});
    if (x.agendar && x.prox) return salir(enCrm.agendar(d.expediente.paciente.id, x.prox));
    if (!r.siguiente) return salir('/consultorio');
    flushSync(() => setSucio(false));
    const sig = await confirmar({ title: `Sigue ${r.siguiente.nombre}`, text: 'Ya espera en la sala.', icon: 'info', confirmButtonText: 'Atender siguiente', cancelButtonText: 'Volver al consultorio' });
    if (!sig.isConfirmed) return salir('/consultorio');
    try { salir(`/consultorio/${(await atender(r.siguiente.cita_id)).id}`); } catch (e2) { toast('error', errorDe(e2)); salir('/consultorio'); }
  }, [d, enviar, hc, id, salir]);

  const descartar = useCallback(async () => {
    if (!(await confirmar({ title: '¿Descartar la consulta?', text: 'Se quita el borrador y el paciente vuelve a «Por atender».', icon: 'warning', confirmButtonText: 'Descartar', cancelButtonText: 'Seguir editando', confirmButtonColor: 'danger' })).isConfirmed) return;
    const r = await enviar(() => pedirDescartar(id));
    if (r) { toast('ok', 'Consulta descartada.'); salir('/consultorio'); }
  }, [enviar, id, salir]);

  useEffect(() => {
    const t = window.setInterval(() => { if (sucio) void guardar(true); }, d.op.opc.autosave_seg * 1000);
    return () => window.clearInterval(t);
  }, [sucio, guardar, d.op.opc.autosave_seg]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.repeat || hayCapaAbierta()) return;
      if (e.key.toLowerCase() === 's') { e.preventDefault(); void guardar(); }
      if (e.key === 'Enter') { e.preventDefault(); void finalizar(); }
    };
    document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [guardar, finalizar]);

  return { f, poner, err, estado, ocupado, guardar, finalizar, descartar };
}
