import { useEffect, useRef, useState } from 'react';
import { MAX_MENSAJE_CHAT, NOMBRE_CHAT, type DetalleConversacion } from '@ecovita/shared';
import { Boton, BotonEnlace, BotonIcono, CampoArea, Icono, toast } from '@/kit';
import { Vacio } from '@/components/ecognia/Vacio';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { diaDe, hora } from './fechas';
import { nombreDe } from './FilaChat';
import { Mensajes } from './Mensajes';
import { Rapidas } from './Rapidas';

/** Quién contesta ahora, dicho para que nadie dude si el paciente está atendido. */
const quienLleva = (d: DetalleConversacion) =>
  d.estado === 'auto' ? (d.pendiente ? 'La recepcionista contesta, pero espera a alguien de la clínica' : 'La recepcionista contesta') : d.atiende ? `La lleva ${d.atiende}` : 'Espera a alguien de la clínica';

function Contestar({ d }: { d: DetalleConversacion }) {
  const [texto, setTexto] = useState(''), [ocupado, setOcupado] = useState(false), [error, setError] = useState('');
  const largo = texto.trim().length;
  const mandar = async () => {
    if (!largo || ocupado) return;
    setOcupado(true); setError('');
    try { await api.enviar('contestar', { id: d.id, texto: texto.trim() }); setTexto(''); } catch (e) { setError((e as Error).message); } finally { setOcupado(false); }
  };
  if (!d.hasta) return <p className="m-0 border-t border-border p-4 text-sm text-muted-foreground">Pasaron más de 24 horas desde su último mensaje y Meta ya no deja escribirle por aquí.{d.telefono ? ' Puedes llamarle.' : ' Cuando vuelva a escribir, podrás contestarle.'}</p>;
  return (
    <form className="flex flex-col gap-2 border-t border-border p-4" noValidate onSubmit={(e) => { e.preventDefault(); void mandar(); }}>
      <Rapidas poner={(r) => { setTexto((t) => (t.trim() ? `${t.trimEnd()} ${r}` : r)); setError(''); }} />
      <CampoArea etiqueta="Tu respuesta" rows={2} maxLength={MAX_MENSAJE_CHAT} contador="cerca" value={texto} error={error} onChange={(e) => { setTexto(e.target.value); setError(''); }}
        ayuda={`${d.estado === 'auto' ? 'Al contestar, la recepcionista se calla en esta conversación. ' : ''}Puedes escribirle hasta ${diaDe(d.hasta).toLowerCase()} a las ${hora(d.hasta)}`}
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void mandar(); } }} />
      <Boton type="submit" variante="primary" icono="send" className="self-end max-sm:w-full pointer-coarse:min-h-12" ocupado={ocupado} disabled={!largo}>Enviar</Boton>
    </form>
  );
}

export function Chat({ id, volver }: { id: number; volver: () => void }) {
  const clave = api.claveDetalle(id), { datos: d, error, recargar } = useConsulta(clave, () => api.abrir(clave), { cadaMs: 8000 });
  const zona = useRef<HTMLDivElement>(null), titulo = useRef<HTMLHeadingElement>(null), [ocupado, setOcupado] = useState('');
  const ultimo = d?.mensajes.at(-1)?.id, listo = !!d;
  useEffect(() => { if (zona.current) zona.current.scrollTop = zona.current.scrollHeight; }, [ultimo]);
  useEffect(() => { if (listo) titulo.current?.focus({ preventScroll: true }); }, [listo]);
  const hacer = async (a: 'tomar' | 'devolver' | 'atendida') => {
    setOcupado(a);
    try { toast('ok', await api.enviar(a, { id })); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(''); }
  };
  if (!d) return <Card className="gap-4 p-4">{error ? <Vacio caso="error" titulo="No se pudo abrir la conversación" detalle={error} onReintentar={recargar} accion={<Boton onClick={volver}>Volver a la lista</Boton>} /> : <div aria-busy="true" className="flex flex-col gap-4"><Skeleton className="h-12" /><Skeleton className="h-64" /></div>}</Card>;
  return (
    <Card className="min-w-0 gap-0 overflow-hidden p-0" role="region" aria-label={`Conversación con ${nombreDe(d)}`}>
      <header className="flex flex-wrap items-center gap-2 border-b border-border p-4">
        <BotonIcono icono="arrow-left" etiqueta="Volver a la lista" className="lg:hidden pointer-coarse:size-12" onClick={volver} />
        <div className="min-w-0 flex-1 basis-48">
          <h2 ref={titulo} tabIndex={-1} className="m-0 text-base font-semibold break-words outline-none">{nombreDe(d)}</h2>
          <p className="m-0 text-sm text-muted-foreground">{NOMBRE_CHAT[d.canal]}{d.nombre && d.telefono ? ` · ${d.telefono}` : ''}</p>
          {d.paciente && <a className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground" href={`/pacientes/${d.paciente.id}`}>Paciente: {d.paciente.nombre}</a>}
        </div>
        <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:*:flex-auto pointer-coarse:*:min-h-12">
          {d.estado === 'persona' ? <Boton tamano="sm" ocupado={ocupado === 'devolver'} onClick={() => void hacer('devolver')}>Devolver a la recepcionista</Boton> : <Boton tamano="sm" ocupado={ocupado === 'tomar'} onClick={() => void hacer('tomar')}>Contestar yo</Boton>}
          {d.pendiente && <Boton tamano="sm" variante="ghost" ocupado={ocupado === 'atendida'} onClick={() => void hacer('atendida')}>Marcar atendida</Boton>}
          <BotonEnlace tamano="sm" variante="ghost" icono="calendar-plus" href={d.paciente ? `/agenda?paciente_id=${d.paciente.id}&canal=conversaciones` : `/agenda?nueva=1&conversacion=${d.id}`}>Agendar cita</BotonEnlace>
        </div>
      </header>
      <p role="status" className="m-0 flex items-center gap-2 border-b border-border p-4 text-sm text-muted-foreground"><Icono n={d.estado === 'auto' ? 'headset' : 'user-round'} className="size-4 flex-none" /> {quienLleva(d)}</p>
      <div ref={zona} className="max-h-112 min-h-64 overflow-y-auto overscroll-contain p-4 scroll-oculto" role="log" aria-label="Mensajes" tabIndex={0}><Mensajes d={d} /></div>
      <Contestar d={d} />
    </Card>
  );
}
