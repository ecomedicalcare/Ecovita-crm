import { useEffect, useState } from 'react';
import { PERFILES_DASH, SECCIONES_DASH, type DatosDash, type MiPanelDash, type SeccionDash } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Interruptor, Modal, toast } from '@/kit';
import { api } from '@/lib/api';

/**
 * «Mi panel» (dash-6, plan §1): ordenar las secciones, ocultar secciones o módulos y fijar módulos al principio. Con
 * botones (subir, bajar, fijar), nunca solo con el mouse, así sirve en táctil y con teclado. Se guarda por usuario.
 */
export const ordenDe = (d: DatosDash): SeccionDash[] => {
  const base = PERFILES_DASH[d.perfil.id].secciones, o = d.mi_panel.orden.filter((s) => base.includes(s));
  return [...o, ...base.filter((s) => !o.includes(s))].filter((s) => !d.mi_panel.ocultas.includes(s));
};

export function ModalMiPanel({ d, abierto, onCerrar, onGuardado }: { d: DatosDash; abierto: boolean; onCerrar: () => void; onGuardado: () => void }) {
  const [m, setM] = useState<MiPanelDash>(d.mi_panel), [ocupado, setOcupado] = useState(false);
  // Solo al abrir: el refresco de cada 2 min no borra lo que se está ordenando sin guardar
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (abierto) setM(d.mi_panel); }, [abierto]);
  const base = PERFILES_DASH[d.perfil.id].secciones, orden = [...m.orden.filter((s) => base.includes(s)), ...base.filter((s) => !m.orden.includes(s))];
  const mover = (i: number, a: number) => { const o = [...orden]; [o[i], o[i + a]] = [o[i + a]!, o[i]!]; setM({ ...m, orden: o }); };
  const ver = (k: string, si: boolean) => setM({ ...m, ocultas: si ? m.ocultas.filter((x) => x !== k) : [...m.ocultas, k] });
  const mods = d.modulos?.ok ? d.modulos.d : [];
  const guardar = async (t: MiPanelDash, msg: string) => {
    setOcupado(true);
    try { await api('/api/dashboard/mi-panel', { method: 'PUT', body: JSON.stringify(t) }); toast('ok', msg); onGuardado(); onCerrar(); }
    catch { toast('error', 'No se pudo guardar tu panel.'); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Personalizar mi panel" subtitulo="Solo cambia lo que ves tú; los datos siguen tus permisos" icono="sliders-horizontal"
      pie={<>
        <Boton variante="ghost" icono="rotate-ccw" disabled={ocupado} onClick={() => void guardar({ orden: [], ocultas: [], fijados: [] }, 'Tu panel volvió a la vista del perfil.')}>Restablecer</Boton>
        <Boton variante="primary" icono="check" disabled={ocupado} onClick={() => void guardar({ ...m, orden }, 'Panel guardado.')}>Guardar</Boton>
      </>}>
      <div className="ck-apilado">
        <span className="ck-label">Secciones</span>
        <ul className="dsh-pu__lista">
          {orden.map((s, i) => (
            <li key={s} className={m.ocultas.includes(s) ? 'is-no' : 'is-si'}>
              <Icono n="grip-vertical" /><span>{SECCIONES_DASH.find(([k]) => k === s)?.[1]}</span>
              <em className="dsh-mp__acc">
                <BotonIcono icono="chevron-up" etiqueta="Subir" disabled={i === 0} onClick={() => mover(i, -1)} />
                <BotonIcono icono="chevron-down" etiqueta="Bajar" disabled={i === orden.length - 1} onClick={() => mover(i, 1)} />
                <Interruptor aria-label="Mostrar" checked={!m.ocultas.includes(s)} onChange={(e) => ver(s, e.target.checked)} />
              </em>
            </li>
          ))}
        </ul>
        {!!mods.length && <>
          <span className="ck-label">Tus módulos · fijados primero</span>
          <ul className="dsh-pu__lista">
            {mods.map((x) => {
              const fijo = m.fijados.includes(x.id);
              return (
                <li key={x.id} className={m.ocultas.includes(x.id) ? 'is-no' : 'is-si'}>
                  <Icono n={x.icono} /><span>{x.titulo}</span>
                  <em className="dsh-mp__acc">
                    <BotonIcono icono="pin" className={fijo ? 'is-on' : ''} etiqueta={fijo ? 'Quitar de fijados' : 'Fijar primero'} aria-pressed={fijo}
                      onClick={() => setM({ ...m, fijados: fijo ? m.fijados.filter((y) => y !== x.id) : [...m.fijados, x.id] })} />
                    <Interruptor aria-label="Mostrar" checked={!m.ocultas.includes(x.id)} onChange={(e) => ver(x.id, e.target.checked)} />
                  </em>
                </li>
              );
            })}
          </ul>
        </>}
      </div>
    </Modal>
  );
}
