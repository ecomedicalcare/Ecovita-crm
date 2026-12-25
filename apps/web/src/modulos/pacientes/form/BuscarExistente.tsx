import { useEffect, useRef, useState } from 'react';
import type { PacienteBusqueda } from '@ecovita/shared';
import { Buscador, Vacio } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { FOCO } from '../clases';
import { sexoClase } from '../piezas';
import { buscar } from '../api';

/** Pestaña «Buscar existente» del modal: nombre, apellido, cédula, código o teléfono. */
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
    <div className="flex flex-col gap-4">
      <Buscador refEntrada={ref} valor={q} onCambiar={setQ} placeholder="Nombre, apellido, cédula, código o teléfono…" etiqueta="Buscar paciente" clase="w-full flex-none" />
      {res === null ? <p className="m-0 text-sm text-muted-foreground">{cargando ? 'Buscando…' : 'Escribe al menos 2 letras para buscar.'}</p>
        : !res.length ? <Vacio icono="user-search" titulo="No se encontró ningún paciente" detalle="Revisa lo escrito o créalo en la pestaña «Crear nuevo»." />
          : (
            <ul className="m-0 grid max-h-96 list-none gap-2 overflow-y-auto p-0" aria-busy={cargando}>
              {res.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => elegir(p)}
                    className={`flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-2xl border border-border bg-card px-3 py-2 text-left text-inherit transition-colors hover:border-primary/45 hover:bg-muted ${FOCO}`}>
                    <span data-sexo={sexoClase(p.sexo)} style={{ ['--p' as string]: 100 }} className="pac-avatar relative inline-grid size-10 flex-none place-items-center rounded-full">
                      <span className="relative grid size-8 place-items-center rounded-full text-xs font-extrabold text-white">{p.iniciales || '?'}</span>
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <b className="break-words">{p.nombreCompleto}</b>
                      <small className="text-xs text-muted-foreground break-words">{[p.codigo, p.edad !== null ? `${p.edad} años` : null, p.cedula || p.pasaporte, p.telefono].filter(Boolean).join(' · ')}</small>
                    </span>
                    <Insignia tono={p.hcId ? 'ok' : 'neutro'}>{p.expediente ?? (p.hcId ? 'Con HC' : 'Sin HC')}</Insignia>
                  </button>
                </li>
              ))}
            </ul>
          )}
    </div>
  );
}
