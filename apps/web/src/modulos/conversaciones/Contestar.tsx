import { useEffect, useRef, useState } from 'react';
import { MAX_MENSAJE_CHAT, MAX_NOTA_CHAT, NOMBRE_CHAT, nombrarCanales, type DetalleConversacion } from '@ecovita/shared';
import { Alternar, Boton, CampoArea, Icono, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { useVista } from '@/lib/consulta';
import * as api from './api';
import { diaDe, hora } from './fechas';
import { Plantillas } from './Plantillas';
import { Rapidas } from './Rapidas';

interface Idea { texto: string; revisar: string[] }
/** Lo que propone la IA: se lee, se pasa a «Tu respuesta» y la persona lo envía. Nunca sale solo. */
function Sugerencia({ s, usar, quitar }: { s: Idea; usar: () => void; quitar: () => void }) {
  return (
    <Aviso tono={s.revisar.length ? 'aviso' : 'info'} icono="sparkles" titulo="Respuesta sugerida">
      <p className="m-0 whitespace-pre-wrap">{s.texto}</p>
      {!!s.revisar.length && <p className="m-0 mt-2 font-semibold">Comprueba antes de enviar: {s.revisar.join(', ')} no está en tus precios.</p>}
      <div className="mt-4 flex flex-wrap gap-2 pointer-coarse:*:min-h-12"><Boton tamano="sm" variante="soft" onClick={usar}>Usar esta respuesta</Boton><Boton tamano="sm" variante="ghost" onClick={quitar}>Descartar</Boton></div>
    </Aviso>
  );
}

function AlPaciente({ d }: { d: DetalleConversacion }) {
  // Lo que se está escribiendo no se pierde al mirar otra conversación (solo en memoria)
  const [texto, setTexto] = useVista(`chat-borrador:${d.id}`, ''), [ocupado, setOcupado] = useState(false), [error, setError] = useState(''), [idea, setIdea] = useState<Idea | null>(null), [pensando, setPensando] = useState(false);
  const largo = texto.trim().length, poner = (t: string) => { setTexto(t); setError(''); };
  /** Se añade a lo escrito: nunca lo borra. */
  const sumar = (t: string) => poner(texto.trim() ? `${texto.trimEnd()} ${t}` : t);
  const mandar = async () => {
    if (!largo || ocupado) return;
    setOcupado(true); setError('');
    try { await api.enviar('contestar', { id: d.id, texto: texto.trim(), visto: api.visto(d) }); setTexto(''); setIdea(null); } catch (e) { setError((e as Error).message); } finally { setOcupado(false); }
  };
  const sugerir = async () => {
    setPensando(true);
    try { setIdea(await api.sugerir(d.id)); } catch (e) { toast('error', (e as Error).message); } finally { setPensando(false); }
  };
  if (!d.hasta) return (
    <>
      <p className="m-0 text-sm text-muted-foreground">Pasaron más de 24 horas desde su último mensaje{d.canal === 'whatsapp' ? '. Meta solo deja escribirle con un mensaje aprobado.' : ' y Meta ya no deja escribirle por aquí. Cuando vuelva a escribir, podrás contestarle.'}</p>
      {d.canal === 'whatsapp' && <Plantillas d={d} />}
    </>
  );
  return (
    <form className="flex flex-col gap-6" noValidate onSubmit={(e) => { e.preventDefault(); void mandar(); }}>
      {idea && <Sugerencia s={idea} usar={() => { sumar(idea.texto); setIdea(null); }} quitar={() => setIdea(null)} />}
      <div className="flex flex-col gap-2">
      <Rapidas poner={sumar} />
      <CampoArea etiqueta={d.unidas.length ? `Tu respuesta por ${NOMBRE_CHAT[d.canal]}` : 'Tu respuesta'} rows={3} maxLength={MAX_MENSAJE_CHAT} contador="cerca" value={texto} error={error} onChange={(e) => poner(e.target.value)}
        ayuda={`${d.estado === 'auto' ? 'Al contestar, la recepcionista se calla en esta conversación. ' : ''}Puedes escribirle hasta ${diaDe(d.hasta).toLowerCase()} a las ${hora(d.hasta)}`}
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void mandar(); } }} />
      <div className="flex flex-wrap justify-end gap-2 max-sm:*:w-full pointer-coarse:*:min-h-12">
        {d.ia.sugerir && <Boton icono="sparkles" ocupado={pensando} onClick={() => void sugerir()}>Sugerir respuesta</Boton>}
        <Boton type="submit" variante="primary" icono="send" ocupado={ocupado} disabled={!largo}>Enviar</Boton>
      </div>
      </div>
    </form>
  );
}

function NotaNueva({ id, listo }: { id: number; listo: () => void }) {
  const [texto, setTexto] = useVista(`chat-nota:${id}`, ''), [ocupado, setOcupado] = useState(false), [error, setError] = useState('');
  const guardar = async () => {
    if (!texto.trim() || ocupado) return;
    setOcupado(true); setError('');
    try { toast('ok', await api.enviar('nota', { id, texto: texto.trim() })); setTexto(''); listo(); } catch (e) { setError((e as Error).message); setOcupado(false); }
  };
  return (
    <form className="flex flex-col gap-2" noValidate onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
      <CampoArea etiqueta="Nota interna" rows={3} maxLength={MAX_NOTA_CHAT} contador="cerca" value={texto} error={error} onChange={(e) => { setTexto(e.target.value); setError(''); }} ayuda="La lee el personal de la clínica. El paciente no la ve." />
      <Boton type="submit" variante="primary" icono="lock" className="self-end max-sm:w-full pointer-coarse:min-h-12" ocupado={ocupado} disabled={!texto.trim()}>Guardar nota</Boton>
    </form>
  );
}

/** Escribirle al paciente o dejar una nota para los compañeros: dos sitios distintos, para que una nota nunca salga como mensaje. */
export function Contestar({ d, ver, enfocar }: { d: DetalleConversacion; ver: (id: number) => void; /** Se llegó cambiando de canal: el foco sigue en el canal elegido. */ enfocar: boolean }) {
  const [modo, setModo] = useState('paciente'), hilos = [d, ...d.unidas].sort((a, b) => a.id - b.id), canales = useRef<HTMLDivElement>(null);
  const esperan = d.unidas.filter((u) => u.pendiente).map((u) => u.canal);
  useEffect(() => { if (enfocar) canales.current?.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]')?.focus({ preventScroll: true }); }, [enfocar]);
  return (
    <div className="flex flex-col gap-4 border-t border-border p-4">
      {/* Unida a otros canales: se contesta por uno, con sus 24 horas y su borrador */}
      <div className="flex flex-wrap gap-2">
        <Alternar etiqueta="Qué vas a escribir" valor={modo} onCambiar={setModo} opciones={[{ valor: 'paciente', etiqueta: 'Mensaje' }, { valor: 'nota', etiqueta: 'Nota' }]} />
        {!!d.unidas.length && modo === 'paciente' && <div ref={canales}><Alternar etiqueta="Por dónde contestar" valor={String(d.id)} onCambiar={(v) => ver(Number(v))} opciones={hilos.map((h) => ({ valor: String(h.id), etiqueta: NOMBRE_CHAT[h.canal] }))} /></div>}
      </div>
      {!!esperan.length && modo === 'paciente' && <p className="m-0 flex items-start gap-2 text-sm text-aviso-texto"><Icono n="clock" className="mt-0.5 size-4 flex-none" /> Por {nombrarCanales(esperan)} también espera respuesta.</p>}
      {/* Queda montada: cambiar a la nota no borra lo que se estaba contestando */}
      <div hidden={modo !== 'paciente'}><div className="flex flex-col gap-4"><AlPaciente d={d} /></div></div>
      {modo === 'nota' && <NotaNueva id={d.id} listo={() => setModo('paciente')} />}
    </div>
  );
}
