import { useState } from 'react';
import { ECO_MEMORIA, NOMBRE_PUBLICO, PUBLICOS_GLOBO, guiaEcoSchema, type GuiaEco, type PublicoGlobo } from '@ecovita/shared';
import { ErrorApi } from '@/lib/api';
import { Boton, Campo, CampoArea, Interruptor, Modal, toast } from '@/kit';
import { Casilla } from '@/components/ecognia/Chips';
import * as api from './api';

export const GUIA_NUEVA: GuiaEco = { id: 0, cuando: '', haz: '', publico: [], activa: true };
/** La que propuso Carlos al aprobar la muestra. */
export const GUIA_EJEMPLO: GuiaEco = { ...GUIA_NUEVA, cuando: 'alguien falte a su cita', haz: 'Busca a quienes faltaron y crea para mañana a las 8 la tarea de llamar a cada uno, ofreciéndole el primer espacio libre.' };

/** eco-21 · Una guía de trabajo: cuándo se sigue, qué hay que hacer y quién la usa. */
export function ModalGuia({ g, nombre, onCerrar }: { g: GuiaEco; nombre: string; onCerrar: () => void }) {
  const [d, setD] = useState(g), [e, setE] = useState<Record<string, string>>({}), [ocupado, setOcupado] = useState(false);
  const [prueba, setPrueba] = useState(''), [sigue, setSigue] = useState<string>('');
  const probar = async () => {
    if (d.cuando.trim().length < 5 || prueba.trim().length < 3) return setSigue('Escribe «Cuando…» y una pregunta.');
    try { setSigue((await api.probarGuia(d.cuando, prueba)).sigue ? 'Sí, con esa pregunta la sigue.' : 'No, con esa pregunta no la sigue. Usa en «Cuando…» las palabras de la pregunta.'); } catch (x) { setSigue((x as Error).message); }
  };
  const poner = (x: Partial<GuiaEco>) => { setD((y) => ({ ...y, ...x })); setE({}); setSigue(''); };
  const marcar = (p: PublicoGlobo, si: boolean) => poner({ publico: si ? [...d.publico, p] : d.publico.filter((x) => x !== p) });
  const guardar = async () => {
    const v = guiaEcoSchema.safeParse(d);
    if (!v.success) return setE(Object.fromEntries(v.error.issues.map((i) => [String(i.path[0]), i.message])));
    setOcupado(true);
    try { toast('ok', await api.guardarGuia(v.data)); onCerrar(); } catch (x) { setE({ [x instanceof ErrorApi && x.codigo === 'cuando' ? 'cuando' : 'haz']: (x as Error).message }); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto onCerrar={onCerrar} titulo={g.id ? 'Editar guía' : 'Nueva guía'} icono="list-checks" tamano="sm" onSubmit={(x) => { x.preventDefault(); void guardar(); }}
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></>}>
      <div className="flex flex-col gap-6">
        <Campo etiqueta="Cuando…" obligatorio maxLength={ECO_MEMORIA.cuando} value={d.cuando} error={e.cuando} placeholder="alguien falte a su cita" ayuda={`${nombre} la sigue cuando la pregunta usa estas palabras. Hazlo corto.`} onChange={(x) => poner({ cuando: x.target.value })} />
        <CampoArea etiqueta="Qué hay que hacer" obligatorio rows={4} maxLength={ECO_MEMORIA.haz} value={d.haz} error={e.haz} ayuda="Como se lo dirías a alguien nuevo. Sin nombres de personas: esto se le pasa a la IA." onChange={(x) => poner({ haz: x.target.value })} />
        <div className="flex flex-col gap-2">
          <Campo etiqueta="Prueba con una pregunta" maxLength={300} value={prueba} placeholder="¿Quién faltó hoy?" onChange={(x) => { setPrueba(x.target.value); setSigue(''); }} onKeyDown={(x) => { if (x.key === 'Enter') { x.preventDefault(); void probar(); } }} />
          <Boton className="self-start max-sm:w-full pointer-coarse:min-h-12" onClick={() => void probar()}>Probar</Boton>
          <p role="status" className="m-0 text-sm">{sigue}</p>
        </div>
        <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
          <legend className="mb-2 p-0 text-sm font-medium">Quién la usa</legend>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 max-xs:grid-cols-1">
            {PUBLICOS_GLOBO.map((p) => <Casilla key={p} amplia className="pointer-coarse:min-h-12 pointer-coarse:items-center" etiqueta={NOMBRE_PUBLICO[p]} checked={d.publico.includes(p)} onCheckedChange={(si) => marcar(p, si === true)} />)}
          </div>
          <p className="m-0 text-xs text-muted-foreground">{d.publico.length ? 'Va según el panel principal que cada persona tiene en Usuarios.' : 'Sin marcar ninguno, la usan todos.'}</p>
        </fieldset>
        <div className="pointer-coarse:*:min-h-12"><Interruptor checked={d.activa} onChange={(x) => poner({ activa: x.target.checked })} etiqueta="Encendida" /></div>
      </div>
    </Modal>
  );
}
