import { useState } from 'react';
import type { GrupoSinAsignar } from '@ecovita/shared';
import { Autocompletar, Boton, Modal, toast } from '@/kit';
import * as api from '../api';

type Est = Awaited<ReturnType<typeof api.estudiosParaAsignar>>[number];

/**
 * pacs-d3 · «Asignar a estudio»: una persona elige el estudio abierto al que van las imágenes del equipo (P0: lo decide
 * alguien, nunca el sistema por adivinanza). Si el equipo propuso uno, sale elegido; se ve el paciente antes de guardar.
 */
export function ModalAsignar({ g, onCerrar }: { g: GrupoSinAsignar | null; onCerrar: () => void }) {
  const [est, setEst] = useState<Est | null>(g?.propuesto ? { id: g.propuesto.id, numero: g.propuesto.numero, paciente: g.propuesto.paciente, tipo: '', fecha: '' } : null);
  const [ocupado, setOcupado] = useState(false);
  const guardar = async () => {
    if (!g || !est) return;
    setOcupado(true);
    try { toast('ok', (await api.asignarImagenes(g.clave, est.id)).msg); onCerrar(); }
    catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto={!!g} onCerrar={onCerrar} icono="link" titulo="Asignar a estudio" tamano="sm"
      pie={<Boton variante="primary" icono="check" ocupado={ocupado} disabled={!est} onClick={() => void guardar()}>Asignar {g?.imagenes ?? 0} {g?.imagenes === 1 ? 'imagen' : 'imágenes'}</Boton>}>
      <div className="grid gap-4">
        <p className="m-0 text-sm text-muted-foreground">El equipo las mandó como <b className="text-foreground">{g?.paciente_nombre || 'sin nombre'}</b>
          {g?.paciente_id_equipo ? <> con el ID <span className="font-mono">{g.paciente_id_equipo}</span></> : null}. Busca el estudio por número, paciente o cédula.</p>
        <Autocompletar<Est> placeholder="Número, paciente o cédula…" aria-label="Buscar estudio" buscar={api.estudiosParaAsignar}
          pintar={(e) => <span className="flex min-w-0 flex-1 flex-col"><b>{e.numero} · {e.paciente}</b><small className="text-xs text-muted-foreground">{[e.tipo, e.fecha].filter(Boolean).join(' · ')}</small></span>}
          elegir={(e) => setEst(e)} vacio={() => 'Ningún estudio abierto coincide.'} />
        {est && <div className="rounded-md border border-border bg-muted p-4 text-sm"><b>{est.numero}</b> · {est.paciente}
          <span className="block text-muted-foreground">Confirma que es el paciente correcto antes de asignar.</span></div>}
      </div>
    </Modal>
  );
}
