import { useEffect, useState } from 'react';
import type { CoincidenciaDup, ResultadoDup } from '@ecovita/shared';
import { Boton, fecha } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { duplicados } from '../api';
import type { Form } from './util';

/**
 * Aviso en vivo «este paciente ya existe» (pacientes_comun.js / modal-nuevo-paciente.php · RONDA 28): se consulta al
 * dejar de escribir nombre, apellido, documento, fecha o teléfono. «Usar este paciente» evita el duplicado; «No es la
 * misma persona» deja crear (salvo documento repetido, que siempre bloquea).
 */
export function useDuplicados(f: Form, excluir = 0) {
  const [dup, setDup] = useState<ResultadoDup | null>(null);
  const [descartados, setDescartados] = useState<number[]>([]);
  const ced = f.docTipo === 'ninguno' ? '' : f.cedula;
  const pas = f.docTipo === 'ninguno' ? '' : f.pasaporte;
  useEffect(() => {
    const listo = (f.nombre.trim().length >= 2 && f.apellido.trim().length >= 2) || ced.replace(/\W/g, '').length >= 5 || pas.replace(/\W/g, '').length >= 5;
    if (!listo) return setDup(null);
    let vivo = true;
    const t = window.setTimeout(() => {
      duplicados({ nombre: f.nombre, apellido: f.apellido, cedula: ced, pasaporte: pas, fechaNacimiento: f.fechaNacimiento, telefono: f.telefono, excluir })
        .then((r) => vivo && setDup(r))
        .catch(() => undefined);
    }, 450);
    return () => {
      vivo = false;
      window.clearTimeout(t);
    };
  }, [f.nombre, f.apellido, ced, pas, f.fechaNacimiento, f.telefono, excluir]);
  const visibles = (dup?.coincidencias ?? []).filter((c) => c.motivo === 'documento' || !descartados.includes(c.id));
  return {
    coincidencias: visibles,
    bloquea: visibles.some((c) => c.motivo === 'documento'),
    /** Hay avisos por nombre que la persona descartó: el alta va con confirmarDuplicado. */
    confirmado: descartados.length > 0,
    descartar: (id: number) => setDescartados((d) => [...d, id]),
    poner: (r: ResultadoDup) => setDup(r),
  };
}

interface Props {
  lista: CoincidenciaDup[];
  usar?: (c: CoincidenciaDup) => void;
  descartar: (id: number) => void;
}

export function AvisoDup({ lista, usar, descartar }: Props) {
  if (!lista.length) return null;
  const bloquea = lista.some((c) => c.motivo === 'documento');
  const fuerte = lista.some((c) => c.nivel === 'fuerte');
  return (
    <Aviso tono={bloquea ? 'peligro' : 'aviso'} icono={bloquea ? 'octagon-alert' : 'triangle-alert'}
      titulo={bloquea ? 'Ya existe un paciente con ese documento' : lista.length === 1 ? 'Puede que este paciente ya esté registrado' : 'Puede que este paciente ya esté registrado (varias coincidencias)'}
      className={fuerte && !bloquea ? 'border-aviso/60' : undefined}>
      <div className="mt-1 grid gap-2" aria-live="polite">
        {lista.map((c) => (
          <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-3 py-2">
            <div className="flex min-w-0 flex-col gap-0.5">
              <strong className="text-sm wrap-anywhere">{c.nombreCompleto}{c.codigo ? ` · ${c.codigo}` : ''}</strong>
              <small className="text-xs text-muted-foreground wrap-anywhere">{[c.razon, c.cedula || c.pasaporte, c.fechaNacimiento ? `Nació ${fecha(c.fechaNacimiento)}` : '', c.telefono].filter(Boolean).join(' · ')}</small>
            </div>
            <div className="flex flex-wrap gap-2">
              {usar && c.activo && <Boton variante="soft" tamano="sm" icono="user-check" onClick={() => usar(c)}>Usar este paciente</Boton>}
              {c.motivo !== 'documento' && <Boton variante="ghost" tamano="sm" onClick={() => descartar(c.id)}>No es la misma persona</Boton>}
            </div>
          </div>
        ))}
      </div>
    </Aviso>
  );
}
