import { useEffect, useState } from 'react';
import { SECCIONES_DASH, type DatosDash, type MiPanelDash } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Interruptor, Modal, toast, Apilado, Rotulo, confirmar, useCambios } from '@/kit';
import { api } from '@/lib/api';
import { ACC_PANEL, filaPanel, LISTA_PANEL } from './clases';
import { seccionesDe } from './usePanel';

/**
 * «Mi panel» (dash-6, plan §1): ordenar las secciones, ocultar secciones o módulos y fijar módulos al principio. Con
 * botones (subir, bajar, fijar), nunca solo con el mouse, así sirve en táctil y con teclado. Se guarda por usuario.
 */

export function ModalMiPanel({ d, abierto, onCerrar, onGuardado }: { d: DatosDash; abierto: boolean; onCerrar: () => void; onGuardado: () => void }) {
  const [m, setM] = useState<MiPanelDash>(d.mi_panel), [ocupado, setOcupado] = useState<'' | 'guardar' | 'restablecer'>('');
  // Solo al abrir: el refresco de cada 2 min no borra lo que se está ordenando sin guardar
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (abierto) setM(d.mi_panel); }, [abierto]);
  const base = seccionesDe(d), orden = [...m.orden.filter((s) => base.includes(s)), ...base.filter((s) => !m.orden.includes(s))];
  const [aviso, setAviso] = useState('');
  const nombre = (s: string) => SECCIONES_DASH.find(([k]) => k === s)?.[1] ?? s;
  // Lo que ordenó en otro perfil se conserva: el médico y el centro no comparten secciones (con-5), y también lo de tarjetas que ya no tiene (con-6)
  const deOtros = m.orden.filter((s) => !base.includes(s));
  const mover = (i: number, a: number) => {
    const o = [...orden], s = o[i]!; [o[i], o[i + a]] = [o[i + a]!, o[i]!]; setM({ ...m, orden: [...o, ...deOtros] });
    // Se anuncia la nueva posición y, si el botón usado queda deshabilitado (primero o último), el foco pasa al otro
    setAviso(`${nombre(s)}, posición ${i + a + 1} de ${o.length}`);
    const j = i + a, dir = j === 0 ? 'bajar' : j === o.length - 1 ? 'subir' : a < 0 ? 'subir' : 'bajar';
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-mover="${s}:${dir}"]`)?.focus());
  };
  const ver = (k: string, si: boolean) => setM({ ...m, ocultas: si ? m.ocultas.filter((x) => x !== k) : [...m.ocultas, k] });
  const mods = d.modulos?.ok ? d.modulos.d : [];
  // Cerrar sin guardar pregunta si hay cambios (M3, FRM-002)
  const { preguntar, cerrarCon } = useCambios(m, abierto, undefined, 'El nuevo orden y lo que ocultaste no se han guardado.');
  const guardar = async (t: MiPanelDash, msg: string, cual: 'guardar' | 'restablecer') => {
    setOcupado(cual);
    try { await api('/api/dashboard/mi-panel', { method: 'PUT', body: JSON.stringify(t) }); toast('ok', msg); onGuardado(); onCerrar(); }
    catch { toast('error', 'No se pudo guardar tu panel. Revisa la conexión e inténtalo de nuevo.'); } finally { setOcupado(''); }
  };
  const restablecer = async () => {
    const r = await confirmar({ title: '¿Restablecer tu panel?', text: 'Vuelve el orden del perfil y se muestran otra vez las secciones y módulos ocultos.',
      confirmButtonText: 'Restablecer el panel', cancelButtonText: 'Cancelar' });
    if (r.isConfirmed) void guardar({ orden: [], ocultas: [], fijados: [] }, 'Tu panel volvió a la vista del perfil.', 'restablecer');
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} antesDeCerrar={preguntar} titulo="Personalizar mi panel" subtitulo="Solo cambia lo que ves tú; los datos siguen tus permisos" icono="sliders-horizontal"
      pie={<>
        <Boton variante="ghost" icono="rotate-ccw" ocupado={ocupado === 'restablecer'} disabled={!!ocupado} onClick={() => void restablecer()}>Restablecer el panel</Boton>
        <Boton variante="ghost" disabled={!!ocupado} onClick={cerrarCon(onCerrar)}>Cancelar</Boton>
        <Boton variante="primary" icono="check" ocupado={ocupado === 'guardar'} disabled={!!ocupado} onClick={() => void guardar({ ...m, orden: [...orden, ...deOtros] }, 'Panel guardado.', 'guardar')}>Guardar el panel</Boton>
      </>}>
      <Apilado>
        <Rotulo>Secciones</Rotulo>
        <span className="sr-only" role="status">{aviso}</span>
        <ul className={LISTA_PANEL}>
          {orden.map((s, i) => (
            <li key={s} className={filaPanel(!m.ocultas.includes(s))}>
              <b className="grid size-5 place-items-center rounded-full bg-primary/12 text-2xs text-foreground" aria-hidden="true">{i + 1}</b><span>{nombre(s)}</span>
              <em className={ACC_PANEL}>
                <BotonIcono icono="chevron-up" etiqueta={`Subir ${nombre(s)}`} data-mover={`${s}:subir`} disabled={i === 0} onClick={() => mover(i, -1)} />
                <BotonIcono icono="chevron-down" etiqueta={`Bajar ${nombre(s)}`} data-mover={`${s}:bajar`} disabled={i === orden.length - 1} onClick={() => mover(i, 1)} />
                <Interruptor aria-label={`Mostrar ${nombre(s)}`} checked={!m.ocultas.includes(s)} onChange={(e) => ver(s, e.target.checked)} />
              </em>
            </li>
          ))}
        </ul>
        {!!mods.length && <>
          <Rotulo>Tus módulos · fijados primero</Rotulo>
          <ul className={LISTA_PANEL}>
            {mods.map((x) => {
              const fijo = m.fijados.includes(x.id);
              return (
                <li key={x.id} className={filaPanel(!m.ocultas.includes(x.id))}>
                  <Icono n={x.icono} /><span>{x.titulo}</span>
                  <em className={ACC_PANEL}>
                    <BotonIcono icono="pin" className={fijo ? 'bg-primary/14 text-foreground' : ''} etiqueta={fijo ? `Quitar ${x.titulo} de fijados` : `Fijar ${x.titulo} primero`} aria-pressed={fijo}
                      onClick={() => setM({ ...m, fijados: fijo ? m.fijados.filter((y) => y !== x.id) : [...m.fijados, x.id] })} />
                    <Interruptor aria-label={`Mostrar ${x.titulo}`} checked={!m.ocultas.includes(x.id)} onChange={(e) => ver(x.id, e.target.checked)} />
                  </em>
                </li>
              );
            })}
          </ul>
        </>}
      </Apilado>
    </Modal>
  );
}
