import { useEffect, useState } from 'react';
import { Icono, Interruptor, Modal, Vacio, nf, toast } from '@/kit';
import { ponerSubcat, subcategorias, type SubcatEval } from './api';

/**
 * «Desde la Agenda» (evaluacion-4): qué tipos de estudio del catálogo crean una evaluación «solicitada» cuando su cita se
 * completa. Encendido de fábrica en certificados y evaluaciones; lo cambia quien configura el sistema (los demás lo ven).
 */
export function ModalAgenda({ abierto, cerrar }: { abierto: boolean; cerrar: () => void }) {
  const [d, setD] = useState<{ lista: SubcatEval[]; puede: boolean } | null>(null);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(0);
  useEffect(() => { if (abierto) { setD(null); setError(''); subcategorias().then(setD).catch((e: Error) => setError(e.message)); } }, [abierto]);
  const poner = async (x: SubcatEval, on: boolean) => {
    setOcupado(x.id);
    try { const r = await ponerSubcat(x.id, on); setD((a) => a && { ...a, lista: a.lista.map((y) => (y.id === x.id ? { ...y, genera: on } : y)) }); toast('ok', r.msg); }
    catch (e) { toast('error', (e as Error).message); } finally { setOcupado(0); }
  };
  const n = d?.lista.filter((x) => x.genera).length ?? 0;
  return (
    <Modal abierto={abierto} onCerrar={cerrar} titulo="Evaluaciones desde la Agenda" icono="calendar-plus" tamano="lg"
      subtitulo="Al completar una cita de estos estudios se crea su evaluación «solicitada», lista para el médico.">
      {error ? <Vacio icono="triangle-alert" error titulo="No se pudo leer el catálogo" detalle={error} />
        : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
        : !d.lista.length ? <Vacio icono="list-tree" titulo="El catálogo no tiene subcategorías" detalle="Se cargan con la copia del CRM (Finanzas › Ítems)." />
        : <div className="ck-apilado em-agenda">
          <p className="ck-hint"><Icono n="info" /> {nf(n)} de {nf(d.lista.length)} subcategoría(s) generan evaluación. Una cita crea una sola evaluación, aunque se complete dos veces o se le vincule el paciente después.
            {!d.puede && ' Solo quien configura el sistema puede cambiarlo.'}</p>
          <ul className="em-agenda__l">
            {d.lista.map((x) => (
              <li key={x.id} className={x.genera ? 'is-on' : ''}>
                <div><b>{x.nombre || `Subcategoría #${x.id}`}</b><small>{[x.categoria, `${nf(x.items)} ítem(s)`].filter(Boolean).join(' · ')}</small></div>
                <Interruptor etiqueta={x.genera ? 'Genera evaluación' : 'No genera'} checked={x.genera} disabled={!d.puede || ocupado === x.id} onChange={(e) => void poner(x, e.target.checked)} />
              </li>))}
          </ul>
        </div>}
    </Modal>
  );
}
