import { useState } from 'react';
import { respuestaClinicaSchema } from '@ecovita/shared';
import { Boton, Campo, CampoArea, Modal, toast } from '@/kit';
import * as api from './api';

export interface RespuestaEnEdicion { id: number; clave: string; pregunta: string; respuesta: string }

/** eco-8 · Escribe lo que la recepcionista contesta a los pacientes. */
export function ModalRespuesta({ r, onCerrar }: { r: RespuestaEnEdicion; onCerrar: () => void }) {
  const [d, setD] = useState(r), [e, setE] = useState<Record<string, string>>({}), [ocupado, setOcupado] = useState(false);
  const guardar = async () => {
    const v = respuestaClinicaSchema.safeParse(d);
    if (!v.success) return setE(Object.fromEntries(v.error.issues.map((i) => [String(i.path[0]), i.message])));
    setOcupado(true);
    try { toast('ok', await api.guardarRespuesta(v.data)); onCerrar(); } catch (x) { setE({ respuesta: (x as Error).message }); } finally { setOcupado(false); }
  };
  const poner = (k: 'pregunta' | 'respuesta', v: string) => { setD({ ...d, [k]: v }); setE({}); };
  return (
    <Modal abierto onCerrar={onCerrar} titulo={d.id ? 'Editar respuesta' : 'Contestar a los pacientes'} icono="message-circle" tamano="sm" onSubmit={(x) => { x.preventDefault(); void guardar(); }}
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></>}>
      <div className="flex flex-col gap-6">
        <Campo etiqueta="Pregunta" obligatorio maxLength={200} value={d.pregunta} error={e.pregunta} ayuda="Como la escribiría un paciente." onChange={(x) => poner('pregunta', x.target.value)} />
        <CampoArea etiqueta="Respuesta" obligatorio rows={4} maxLength={600} value={d.respuesta} error={e.respuesta} ayuda="El paciente la lee tal cual. No pongas consejos médicos ni datos de nadie." onChange={(x) => poner('respuesta', x.target.value)} />
      </div>
    </Modal>
  );
}
