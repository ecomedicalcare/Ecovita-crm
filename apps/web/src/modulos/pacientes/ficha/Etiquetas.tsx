import { useEffect, useRef, useState } from 'react';
import { ETIQUETAS_PACIENTE } from '@ecovita/shared';
import { Icono, toast } from '@/kit';
import { invalidar } from '@/lib/consulta';
import { etiquetas as guardar } from '../api';
import '@/kit/estilos/modulos/pacientes-ficha.css';

/** Etiquetas rápidas de la ficha (pacientes-extra.js · guardar_etiquetas): chips de color y un selector para cambiarlas. */
export function Etiquetas({ id, lista, editar }: { id: number; lista: string[]; editar: boolean }) {
  const [abierto, setAbierto] = useState(false);
  const [sel, setSel] = useState(lista);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => setSel(lista), [lista]);
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setAbierto(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAbierto(false);
    document.addEventListener('pointerdown', fuera);
    document.addEventListener('keydown', esc);
    return () => (document.removeEventListener('pointerdown', fuera), document.removeEventListener('keydown', esc));
  }, [abierto]);
  const alternar = async (k: string) => {
    const nueva = sel.includes(k) ? sel.filter((x) => x !== k) : [...sel, k];
    setSel(nueva);
    try {
      const r = await guardar(id, nueva);
      if (!r.success) (toast('error', r.error), setSel(sel));
      else invalidar('/api/pacientes');
    } catch {
      toast('error', 'No se pudo conectar con el servidor.');
      setSel(sel);
    }
  };
  return (
    <div className="pv-etq" ref={ref}>
      {sel.map((k) => {
        const e = ETIQUETAS_PACIENTE[k];
        return e ? <span key={k} className="pv-etq__chip" style={{ ['--c' as string]: e[2] }}><Icono n={e[1]} /> {e[0]}</span> : null;
      })}
      {editar && (
        <button type="button" className="pv-etq__add" aria-haspopup="true" aria-expanded={abierto} onClick={() => setAbierto((v) => !v)}>
          <Icono n={sel.length ? 'pencil' : 'tag'} /> {sel.length ? 'Etiquetas' : 'Agregar etiqueta'}
        </button>
      )}
      {abierto && (
        <div className="pv-etq__pop eco-pac-etqpop" role="dialog" aria-label="Etiquetas del paciente">
          <b>Etiquetas del paciente</b><small>Se ven en la lista y en su ficha. Toca para poner o quitar.</small>
          <div className="pv-etq__ops">
            {Object.entries(ETIQUETAS_PACIENTE).map(([k, [t, ico, c]]) => (
              <button key={k} type="button" className={sel.includes(k) ? 'is-on' : ''} style={{ ['--c' as string]: c }} aria-pressed={sel.includes(k)} onClick={() => void alternar(k)}>
                <Icono n={ico} /> {t}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
