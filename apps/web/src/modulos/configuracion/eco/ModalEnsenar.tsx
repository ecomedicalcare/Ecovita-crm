import { useState } from 'react';
import type { AdminEco, PendienteEco } from '@ecovita/shared';
import { Boton, Modal, Seleccion, toast } from '@/kit';
import { nombreEco } from '@/marco/eco/identidad';
import * as api from './api';

/** Une una pregunta con la respuesta que le toca. Desde ahí Eco la contesta para todos. */
export function ModalEnsenar({ p, temas, onCerrar }: { p: PendienteEco; temas: AdminEco['temas']; onCerrar: () => void }) {
  const [tema, setTema] = useState(p.sugerido ?? ''), [ocupado, setOcupado] = useState(false), [error, setError] = useState<string | null>(null);
  const guardar = async () => {
    if (!tema) return setError('Elige la respuesta que le toca.');
    setOcupado(true);
    try { toast('ok', await api.ensenar(p.clave, tema)); onCerrar(); } catch (e) { setError((e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto onCerrar={onCerrar} titulo={`Enseñar a ${nombreEco()}`} icono="graduation-cap" tamano="sm" onSubmit={(e) => { e.preventDefault(); void guardar(); }}
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" ocupado={ocupado} onClick={() => void guardar()}>Enseñar</Boton></>}>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2 text-sm">
          <span className="text-xs text-muted-foreground">Preguntaron</span>
          <b className="font-semibold break-words">«{p.pregunta}»</b>
        </div>
        <Seleccion etiqueta="Respuesta que le toca" obligatorio valor={tema} error={error} onCambiar={(v) => { setTema(v); setError(null); }}
          ayuda={p.sugerido ? 'Es la que parece tocarle. Cámbiala si no es esa.' : undefined}
          opciones={temas.map((t) => ({ valor: t.id, etiqueta: t.titulo, grupo: t.grupo }))} />
      </div>
    </Modal>
  );
}
