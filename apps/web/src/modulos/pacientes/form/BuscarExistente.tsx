import { useEffect, useRef, useState } from 'react';
import type { PacienteBusqueda } from '@ecovita/shared';
import { Icono, Vacio } from '@/kit';
import { buscar } from '../api';

/** Pestaña «Buscar existente» del modal (buscar_paciente_ajax): nombre, apellido, cédula, código o teléfono. */
export function BuscarExistente({ elegir }: { elegir: (p: PacienteBusqueda) => void }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState<PacienteBusqueda[] | null>(null);
  const [cargando, setCargando] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);
  useEffect(() => {
    if (q.trim().length < 2) return setRes(null);
    let vivo = true;
    setCargando(true);
    const t = window.setTimeout(() => {
      buscar(q.trim()).then((r) => vivo && setRes(r)).catch(() => vivo && setRes([])).finally(() => vivo && setCargando(false));
    }, 300);
    return () => {
      vivo = false;
      window.clearTimeout(t);
    };
  }, [q]);
  return (
    <div className="eco-pac-buscar-ex">
      <label className="ck-search">
        <Icono n="search" />
        <input ref={ref} type="search" className="ck-input" placeholder="Nombre, apellido, cédula, código o teléfono…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar paciente" />
      </label>
      {res === null ? <p className="ck-hint">{cargando ? 'Buscando…' : 'Escribe al menos 2 letras para buscar.'}</p>
        : !res.length ? <Vacio icono="user-search" titulo="No se encontró ningún paciente" detalle="Revisa lo escrito o créalo en la pestaña «Crear nuevo»." />
          : (
            <ul className="eco-pac-res" aria-busy={cargando}>
              {res.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => elegir(p)}>
                    <span className={`eco-pac-av is-${p.sexo === 'F' ? 'f' : p.sexo === 'M' ? 'm' : 'o'}`} style={{ ['--p' as string]: 100 }}><span>{p.iniciales || '?'}</span></span>
                    <span className="eco-pac-res__t">
                      <b>{p.nombreCompleto}</b>
                      <small>{[p.codigo, p.edad !== null ? `${p.edad} años` : null, p.cedula || p.pasaporte, p.telefono].filter(Boolean).join(' · ')}</small>
                    </span>
                    <span className={`eco-pac-hc ${p.hcId ? 'is-ok' : 'is-none'}`}>{p.expediente ?? (p.hcId ? 'Con HC' : 'Sin HC')}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
    </div>
  );
}
