import { useEffect, useState } from 'react';
import { Boton, Cargando, Icono, Interruptor, Modal, Vacio, nf, toast } from '@/kit';
import { cn } from '@/lib/utils';
import { ponerSubcat, subcategorias, type SubcatEval } from './api';
import { APOYO, FILA_CAJA } from './clases';

/**
 * «Desde la Agenda» (evaluacion-4): qué tipos de estudio del catálogo crean una evaluación «solicitada» cuando su cita se
 * completa. Encendido de fábrica en certificados y evaluaciones; lo cambia quien configura el sistema (los demás lo ven).
 */
export function ModalAgenda({ abierto, cerrar }: { abierto: boolean; cerrar: () => void }) {
  const [d, setD] = useState<{ lista: SubcatEval[]; puede: boolean } | null>(null);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(0);
  const cargar = () => { setD(null); setError(''); subcategorias().then(setD).catch((e: Error) => setError(e.message)); };
  useEffect(() => { if (abierto) cargar(); }, [abierto]);
  const poner = async (x: SubcatEval, on: boolean) => {
    setOcupado(x.id);
    try { const r = await ponerSubcat(x.id, on); setD((a) => a && { ...a, lista: a.lista.map((y) => (y.id === x.id ? { ...y, genera: on } : y)) }); toast('ok', r.msg); }
    catch (e) { toast('error', (e as Error).message); } finally { setOcupado(0); }
  };
  const n = d?.lista.filter((x) => x.genera).length ?? 0;
  return (
    <Modal abierto={abierto} onCerrar={cerrar} titulo="Evaluaciones desde la Agenda" icono="calendar-plus" tamano="lg"
      subtitulo="Al completar una cita de estos estudios se crea su evaluación «solicitada», lista para el médico.">
      {error ? <Vacio icono="triangle-alert" error titulo="No se pudo leer el catálogo" detalle={error} extra={<Boton variante="ghost" icono="rotate-ccw" onClick={cargar}>Reintentar</Boton>} />
        : !d ? <Cargando />
        : !d.lista.length ? <Vacio icono="list-tree" titulo="El catálogo no tiene subcategorías" detalle="Se agregan en Finanzas › Ítems." />
        : <div className="flex flex-col gap-4">
          <p className={APOYO}><Icono n="info" /><span>{nf(n)} de {nf(d.lista.length)} {d.lista.length === 1 ? 'estudio genera' : 'estudios generan'} evaluación. Una cita crea una sola evaluación, aunque se complete dos veces o se le vincule el paciente después.
            {!d.puede && ' Solo quien configura el sistema puede cambiarlo.'}</span></p>
          <ul className="m-0 grid list-none grid-cols-1 gap-2 p-0">
            {d.lista.map((x) => (
              <li key={x.id} className={cn(FILA_CAJA, x.genera && 'border-primary bg-muted')}>
                <span className="grid min-w-0 gap-1"><b className="font-semibold break-words">{x.nombre || `Subcategoría #${x.id}`}</b>
                  <small className="text-sm text-muted-foreground">{[x.categoria, `${nf(x.items)} ítem${x.items === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}</small></span>
                <Interruptor etiqueta={x.genera ? 'Genera evaluación' : 'No genera'} aria-label={`${x.nombre}: generar evaluación`} checked={x.genera} disabled={!d.puede || ocupado === x.id} onChange={(e) => void poner(x, e.target.checked)} />
              </li>))}
          </ul>
        </div>}
    </Modal>
  );
}
