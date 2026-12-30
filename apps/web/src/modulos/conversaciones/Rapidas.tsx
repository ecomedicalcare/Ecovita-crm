import { useState } from 'react';
import { Boton, CampoArea, Modal, toast } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/**
 * Respuestas rápidas (tanda L de la auditoría de la Agenda, 29-dic-2026): un toque pone la frase en «Tu respuesta» para
 * revisarla antes de enviar. Son de la clínica; quien configura el Asistente IA las cambia aquí mismo (una por línea).
 */
export function Rapidas({ poner }: { poner: (t: string) => void }) {
  const { datos: d } = useConsulta(api.CLAVE_RAPIDAS, () => api.rapidas());
  const [editar, setEditar] = useState(false), [texto, setTexto] = useState(''), [ocupado, setOcupado] = useState(false);
  if (!d) return null;
  const guardar = async () => {
    setOcupado(true);
    try { toast('ok', await api.guardarRapidas(texto.split('\n'))); setEditar(false); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <div role="group" aria-label="Respuestas rápidas" className="flex gap-2 overflow-x-auto scroll-oculto pointer-coarse:*:min-h-12">
      {d.respuestas.map((r) => <Chip key={r} className="max-w-64 flex-none" title={r} onClick={() => poner(r)}><span className="truncate">{r}</span></Chip>)}
      {d.editar && <Chip className="flex-none" icono="pencil" onClick={() => { setTexto(d.respuestas.join('\n')); setEditar(true); }}>Editar</Chip>}
      <Modal abierto={editar} onCerrar={() => setEditar(false)} titulo="Respuestas rápidas" icono="messages-square" tamano="sm"
        pie={<><Boton variante="ghost" onClick={() => setEditar(false)}>Cancelar</Boton><Boton variante="primary" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></>}>
        <CampoArea etiqueta="Una respuesta por línea" rows={8} value={texto} onChange={(e) => setTexto(e.target.value)}
          ayuda="Hasta 12. Las ve todo el que contesta conversaciones. Déjalo vacío para volver a las de siempre." />
      </Modal>
    </div>
  );
}
