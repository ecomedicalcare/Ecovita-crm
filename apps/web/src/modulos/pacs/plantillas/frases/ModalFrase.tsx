import { useRef, useState } from 'react';
import { MODALIDADES_PACS, MODALIDAD_PACS, SECCIONES_INFORME, type FrasePacs, type ModalidadPacs, type SeccionInforme } from '@ecovita/shared';
import { Boton, Campo, Interruptor, Modal, Seleccion, confirmar, toast } from '@/kit';
import * as api from '../../api';
import { EditorFrase, type EditorFraseRef } from './EditorFrase';

/** inf-4: crear o cambiar una frase rápida (atajo, título, modalidad, sección, activa y el texto con sus campos). */
type Pedido = { frase: FrasePacs | null } | null;
const TODAS = 'todas'; // Radix Select no acepta un valor vacío

export function ModalFrase({ pedido, onCerrar }: { pedido: Pedido; onCerrar: () => void }) {
  if (!pedido) return null;
  return <Formulario key={pedido.frase?.id ?? 'nueva'} f={pedido.frase} onCerrar={onCerrar} />;
}

function Formulario({ f, onCerrar }: { f: FrasePacs | null; onCerrar: () => void }) {
  const [atajo, setAtajo] = useState(f?.atajo ?? ''), [titulo, setTitulo] = useState(f?.titulo ?? '');
  const [modalidad, setModalidad] = useState<string>(f?.modalidad ?? TODAS), [seccion, setSeccion] = useState<string>(f?.seccion ?? TODAS);
  const [activa, setActiva] = useState(f?.activa ?? true), [error, setError] = useState(''), [ocupado, setOcupado] = useState(false);
  const sucio = useRef(false), texto = useRef<EditorFraseRef>(null);
  const tocar = () => { sucio.current = true; setError(''); };
  const salir = async () => !sucio.current || (await confirmar({ title: '¿Descartar los cambios?', text: 'La frase no se guardará.', confirmButtonText: 'Descartar' })).isConfirmed;
  const guardar = async (ev?: React.FormEvent) => {
    ev?.preventDefault();
    if (texto.current?.vacio()) { setError('Escribe el texto de la frase.'); return; }
    setOcupado(true);
    try {
      const r = await api.guardarFrase({ frase_id: f?.id ?? 0, atajo: atajo.trim().replace(/^\//, ''), titulo: titulo.trim(), html: texto.current?.html() ?? '',
        modalidad: (modalidad === TODAS ? null : modalidad) as ModalidadPacs | null, seccion: (seccion === TODAS ? null : seccion) as SeccionInforme | null, activa });
      toast('ok', r.msg); sucio.current = false; onCerrar();
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setOcupado(false); }
  };
  return (
    <Modal abierto onCerrar={onCerrar} antesDeCerrar={salir} tamano="lg" icono="zap" titulo={f ? `Frase «/${f.atajo}»` : 'Nueva frase rápida'}
      subtitulo="Se inserta al escribir «/» y el atajo en el informe." onSubmit={(e) => void guardar(e)}
      pie={<><Boton variante="ghost" onClick={() => void salir().then((ok) => ok && onCerrar())}>Cancelar</Boton>
        <Boton variante="primary" icono="circle-check" disabled={ocupado} onClick={() => void guardar()}>{ocupado ? 'Guardando…' : 'Guardar frase'}</Boton></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Atajo" obligatorio ayuda="Sin espacios. Ej.: quiste, adenopatia, tiroides-normal." value={atajo} maxLength={30}
          onChange={(e) => { setAtajo(e.target.value.replace(/\s/g, '-')); tocar(); }} />
        <Campo etiqueta="Título" obligatorio ayuda="Lo que se lee en la lista del «/»." value={titulo} maxLength={80} onChange={(e) => { setTitulo(e.target.value); tocar(); }} />
        <Seleccion etiqueta="Modalidad" valor={modalidad} onCambiar={(v) => { setModalidad(v); tocar(); }}
          opciones={[{ valor: TODAS, etiqueta: 'Todas' }, ...MODALIDADES_PACS.map((m) => ({ valor: m, etiqueta: MODALIDAD_PACS[m].l }))]} />
        <Seleccion etiqueta="Sección" valor={seccion} onCambiar={(v) => { setSeccion(v); tocar(); }}
          opciones={[{ valor: TODAS, etiqueta: 'Cualquiera' }, ...SECCIONES_INFORME.map((s) => ({ valor: s.k, etiqueta: s.t }))]} />
      </div>
      <div className="grid gap-2">
        <p className="m-0 text-sm font-semibold">Texto de la frase</p>
        <p className="m-0 text-xs text-muted-foreground">Usa <b>＋ Campo</b> para dejar medidas u opciones por llenar; al insertarla, el cursor va al primer campo.</p>
        <EditorFrase ref={texto} inicial={f?.html ?? ''} alCambiar={tocar} />
      </div>
      <Interruptor etiqueta="Activa · se ofrece al escribir «/»" checked={activa} onChange={(e) => { setActiva(e.target.checked); tocar(); }} />
      {error && <p role="alert" className="m-0 text-sm font-semibold text-destructive">{error}</p>}
    </Modal>
  );
}
