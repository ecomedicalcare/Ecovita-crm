import { useMemo, useState } from 'react';
import { ECO_GLOBO, NOMBRE_PUBLICO, PUBLICOS_GLOBO, mensajeGloboSchema, type MensajeGlobo, type PublicoGlobo, type ToqueGlobo } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { Boton, Campo, CampoArea, Fecha, Interruptor, Modal, Seleccion, toast } from '@/kit';
import { Casilla } from '@/components/ecognia/Chips';
import { gruposDe } from '@/marco/eco/recorridos';
import * as api from './api';

export const MENSAJE_NUEVO: MensajeGlobo = { id: 0, texto: '', toque: 'nada', valor: '', publico: [], desde: '', hasta: '', activo: true };

/** eco-10 · Un mensaje de la clínica para el globito: qué dice, qué hace al tocarlo, quién lo ve y en qué días. */
export function ModalMensaje({ m, nombre, onCerrar }: { m: MensajeGlobo; nombre: string; onCerrar: () => void }) {
  const { usuario } = useAuth(), [d, setD] = useState(m), [e, setE] = useState<Record<string, string>>({}), [ocupado, setOcupado] = useState(false);
  const recorridos = useMemo(() => gruposDe({ permisos: usuario?.permisos ?? [], rol: usuario?.rol }).flatMap((g) => g.items).map((r) => ({ valor: r.clave, etiqueta: r.titulo })), [usuario]);
  const poner = (x: Partial<MensajeGlobo>) => { setD((y) => ({ ...y, ...x })); setE({}); };
  const marcar = (p: PublicoGlobo, si: boolean) => poner({ publico: si ? [...d.publico, p] : d.publico.filter((x) => x !== p) });
  const guardar = async () => {
    const v = mensajeGloboSchema.safeParse(d);
    if (!v.success) return setE(Object.fromEntries(v.error.issues.map((i) => [String(i.path[0]), i.message])));
    setOcupado(true);
    try { toast('ok', await api.guardarMensaje(v.data)); onCerrar(); } catch (x) { setE({ texto: (x as Error).message }); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto onCerrar={onCerrar} titulo={m.id ? 'Editar mensaje' : 'Nuevo mensaje'} icono="message-circle" tamano="sm" onSubmit={(x) => { x.preventDefault(); void guardar(); }}
      pie={<><Boton onClick={onCerrar}>Cancelar</Boton><Boton variante="primary" ocupado={ocupado} onClick={() => void guardar()}>Guardar</Boton></>}>
      <div className="flex flex-col gap-6">
        <CampoArea etiqueta="Mensaje" obligatorio rows={2} maxLength={ECO_GLOBO.texto} value={d.texto} error={e.texto} ayuda="Se ve en pantalla: no pongas datos de pacientes." onChange={(x) => poner({ texto: x.target.value })} />
        <Seleccion etiqueta="Al tocarlo" valor={d.toque} onCambiar={(v) => poner({ toque: v as ToqueGlobo, valor: '' })}
          opciones={[{ valor: 'nada', etiqueta: 'Nada, solo informa' }, { valor: 'eco', etiqueta: `Abre a ${nombre}` }, { valor: 'pregunta', etiqueta: `Le hace una pregunta a ${nombre}` }, { valor: 'recorrido', etiqueta: 'Empieza un recorrido' }]} />
        {d.toque === 'pregunta' && <Campo etiqueta="Pregunta" obligatorio maxLength={200} value={d.valor} error={e.valor} ayuda="Como la escribirías tú. Cada quien recibe la respuesta según sus permisos." onChange={(x) => poner({ valor: x.target.value })} />}
        {d.toque === 'recorrido' && <Seleccion etiqueta="Recorrido" obligatorio valor={d.valor} error={e.valor} placeholder="Elige un recorrido" opciones={recorridos} onCambiar={(v) => poner({ valor: v })} />}
        <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
          <legend className="mb-2 p-0 text-sm font-medium">Quién lo ve</legend>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 max-xs:grid-cols-1">
            {PUBLICOS_GLOBO.map((p) => <Casilla key={p} amplia className="pointer-coarse:min-h-12 pointer-coarse:items-center" etiqueta={NOMBRE_PUBLICO[p]} checked={d.publico.includes(p)} onCheckedChange={(si) => marcar(p, si === true)} />)}
          </div>
          <p className="m-0 text-xs text-muted-foreground">{d.publico.length ? 'Va según el panel principal que cada persona tiene en Usuarios.' : 'Sin marcar ninguno, lo ven todos.'}</p>
        </fieldset>
        <div className="grid grid-cols-2 gap-4 max-xs:grid-cols-1">
          <Fecha etiqueta="Desde" valor={d.desde} max={d.hasta || undefined} error={e.desde} placeholder="Ya" onCambiar={(v) => poner({ desde: v })} />
          <Fecha etiqueta="Hasta" valor={d.hasta} min={d.desde || undefined} error={e.hasta} placeholder="Sin final" onCambiar={(v) => poner({ hasta: v })} />
        </div>
        <div className="pointer-coarse:*:min-h-12"><Interruptor checked={d.activo} onChange={(x) => poner({ activo: x.target.checked })} etiqueta="Encendido" /></div>
      </div>
    </Modal>
  );
}
