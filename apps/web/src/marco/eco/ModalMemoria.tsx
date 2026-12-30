import { useRef, useState, type FormEvent } from 'react';
import { ECO_MEMORIA, type HacerEco } from '@ecovita/shared';
import { Boton, BotonIcono, Campo, Modal, toast } from '@/kit';
import { Vacio } from '@/components/ecognia/Vacio';
import { Skeleton } from '@/components/ui/skeleton';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { useNombreEco } from './identidad';

/** eco-20 (Carlos, 29-dic-2026) · Lo que Eco recuerda de esta persona: verlo, agregar y borrar. Solo lo ve ella; lo aplica la IA de pago. */
export function ModalMemoria({ onCerrar }: { onCerrar: () => void }) {
  const nombre = useNombreEco(), { datos: d, error, recargar } = useConsulta(api.CLAVE_MEMORIA, api.memoria);
  const [texto, setTexto] = useState(''), [ocupado, setOcupado] = useState(false), [fallo, setFallo] = useState(''), lista = useRef<HTMLUListElement>(null);
  const correr = async (que: HacerEco, alFallar: (t: string) => void) => {
    setOcupado(true); setFallo('');
    try { toast('ok', (await api.hacer(que)).texto); return true; } catch (e) { alFallar((e as Error).message); return false; } finally { setOcupado(false); }
  };
  const agregar = async (e?: FormEvent) => {
    e?.preventDefault();
    if (ocupado) return;
    if (texto.trim().length < 3) return setFallo('Escribe qué debo recordar.');
    if (await correr({ pedido: { que: 'recuerdo_guardar', texto: texto.trim() } }, setFallo)) setTexto('');
  };
  // El botón que tenía el foco se va con su fila
  const borrar = async (id: number) => { if (await correr({ pedido: { que: 'recuerdo_olvidar', id } }, (t) => toast('error', t))) lista.current?.focus({ preventScroll: true }); };
  return (
    <Modal abierto onCerrar={onCerrar} titulo="Lo que recuerdo de ti" icono="brain" tamano="sm" pie={<Boton onClick={onCerrar}>Cerrar</Boton>}>
      {!d ? (error ? <Vacio caso="error" titulo="No se pudo cargar" detalle={error} onReintentar={recargar} /> : <Skeleton className="h-48" />) : (
        <div className="flex flex-col gap-6">
          <p className="m-0 text-sm text-muted-foreground">{d.puede ? `Cómo te gusta trabajar. Nadie más de la clínica lo ve. Se le pasa a la IA de pago con cada pregunta que le haces, para que ${nombre} lo tenga en cuenta.` : 'La IA de pago está apagada para ti: por ahora no se usa. Solo lo ves tú, y puedes borrarlo.'}</p>
          {d.puede && (
            <form className="flex flex-col gap-4" noValidate onSubmit={(e) => void agregar(e)}>
              <Campo etiqueta="Algo nuevo" maxLength={ECO_MEMORIA.texto} value={texto} error={fallo} placeholder="Prefiero las tareas a las 8 de la mañana" ayuda="Sin nombres, cédulas ni teléfonos." onChange={(e) => { setTexto(e.target.value); setFallo(''); }} />
              <Boton type="submit" variante="primary" icono="plus" className="self-start max-sm:w-full pointer-coarse:min-h-12" ocupado={ocupado}>Recordar</Boton>
            </form>
          )}
          <ul ref={lista} tabIndex={-1} aria-label="Lo que recuerdo" className="m-0 flex list-none flex-col gap-2 p-0 outline-none">
            {d.recuerdos.map((r) => (
              <li key={r.id} className="flex items-center gap-2 rounded-lg bg-muted p-2 pl-4 text-sm">
                <span className="min-w-0 flex-1 break-words">{r.texto}</span>
                <BotonIcono icono="trash-2" etiqueta={`Olvidar «${r.texto}»`} className="flex-none pointer-coarse:size-12" disabled={ocupado} onClick={() => void borrar(r.id)} />
              </li>
            ))}
            {!d.recuerdos.length && <li className="text-sm text-muted-foreground">Todavía no recuerdo nada de ti.</li>}
          </ul>
        </div>
      )}
    </Modal>
  );
}
