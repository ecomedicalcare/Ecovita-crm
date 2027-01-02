import { useEffect, useRef, useState } from 'react';
import { NOMBRE_CHAT, nombrarCanales, tienePermiso, type DetalleConversacion, type ListaConversaciones } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { Boton, BotonIcono, Icono, Panel, abrirMenu, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { Contestar } from './Contestar';
import { Ficha } from './Ficha';
import { Espera, nombreDe } from './FilaChat';
import { Mensajes } from './Mensajes';

/** Desde cuántos mensajes se resume sola la conversación al tomarla. */
const LARGA = 12;

/** Quién contesta ahora, dicho para que nadie dude si el paciente está atendido. */
const quienLleva = (d: DetalleConversacion) =>
  d.estado === 'auto' ? (d.pendiente ? 'La recepcionista contesta, pero espera a alguien de la clínica' : 'La recepcionista contesta') : d.atiende ? `La lleva ${d.atiende}` : 'Espera a alguien de la clínica';

export function Chat({ id, lista, ancha, cita, agendarle, volver, ver, porCanal }: { /** Se llegó desde otro canal de la misma persona. */ porCanal: boolean; /** Pasar a otra conversación de la misma persona. */ ver: (id: number) => void; /** Hay una cita abierta al lado. */ cita: boolean; agendarle: (d: DetalleConversacion, paciente?: number) => void; id: number; lista?: ListaConversaciones; ancha: boolean; volver: () => void }) {
  const clave = api.claveDetalle(id), { datos: d, error, recargar } = useConsulta(clave, () => api.abrir(clave), { cadaMs: 30_000 }), { usuario } = useAuth();
  const zona = useRef<HTMLDivElement>(null), titulo = useRef<HTMLHeadingElement>(null), [ocupado, setOcupado] = useState('');
  const [verFicha, setVerFicha] = useState(false), [resumen, setResumen] = useState<string[] | null>(null);
  const ultimo = `${d?.mensajes.at(-1)?.id}-${d?.notas.at(-1)?.id}-${d?.envios.at(-1)?.id}`, listo = !!d, crea = tienePermiso(usuario?.permisos ?? [], usuario?.rol, 'puede_crear_citas');
  useEffect(() => { if (zona.current) zona.current.scrollTop = zona.current.scrollHeight; }, [ultimo]);
  useEffect(() => { if (listo && !porCanal) titulo.current?.focus({ preventScroll: true }); }, [listo]); // eslint-disable-line react-hooks/exhaustive-deps
  const resumir = async (callado = false) => {
    setOcupado('resumir');
    try { setResumen((await api.resumir(id)).puntos); } catch (e) { if (!callado) toast('error', (e as Error).message); } finally { setOcupado(''); }
  };
  const hacer = async (a: 'tomar' | 'devolver' | 'atendida') => {
    setOcupado(a);
    try { toast('ok', await api.enviar(a, { id, visto: d && api.visto(d) })); setOcupado(''); if (a === 'tomar' && d?.ia.resumir && d.mensajes.length >= LARGA && !resumen) await resumir(true); }
    catch (e) { toast('error', (e as Error).message); setOcupado(''); }
  };
  if (!d) return <Card className="min-w-0 gap-4 self-start p-4 lg:col-span-2 xl:col-span-3">{error ? <Vacio caso="error" titulo="No se pudo abrir la conversación" detalle={error} onReintentar={recargar} accion={<Boton onClick={volver}>Volver a la lista</Boton>} /> : <div aria-busy="true" className="flex flex-col gap-4"><Skeleton className="h-12" /><Skeleton className="h-64" /></div>}</Card>;
  const suTelefono = d.telefono ?? d.unidas.find((u) => u.telefono)?.telefono;
  const agendar = crea ? (paciente?: number) => { setVerFicha(false); agendarle(d, paciente); } : undefined, ficha = <Ficha d={d} lista={lista} agendar={agendar} />;
  return (
    <>
      {/* Con la cita abierta al lado, la conversación se encoge para que se siga leyendo entera */}
      <Card className={cn('min-w-0 gap-0 self-start overflow-hidden p-0 lg:col-span-2', cita && 'xl:mr-60')} role="region" aria-label={`Conversación con ${nombreDe(d)}`}>
        <header className="flex flex-wrap items-center gap-2 border-b border-border p-4">
          <BotonIcono icono="arrow-left" etiqueta="Volver a la lista" className="lg:hidden pointer-coarse:size-12" onClick={volver} />
          <div className="min-w-0 flex-1 basis-40">
            <h2 ref={titulo} tabIndex={-1} className="m-0 text-base font-semibold break-words outline-none">{nombreDe(d)}</h2>
            <p className="m-0 text-sm text-muted-foreground">{nombrarCanales([d.canal, ...d.unidas.map((u) => u.canal)])}{d.nombre && suTelefono ? ` · ${suTelefono}` : ''}</p>
          </div>
          <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:*:flex-auto pointer-coarse:*:min-h-12">
            {d.estado === 'persona' ? <Boton tamano="sm" ocupado={ocupado === 'devolver'} onClick={() => void hacer('devolver')}>Devolver a la recepcionista</Boton> : <Boton tamano="sm" variante="soft" ocupado={ocupado === 'tomar'} onClick={() => void hacer('tomar')}>Contestar yo</Boton>}
            {d.pendiente && ancha && <Boton tamano="sm" variante="ghost" ocupado={ocupado === 'atendida'} onClick={() => void hacer('atendida')}>Marcar atendida</Boton>}
            {!ancha && <Boton tamano="sm" variante="ghost" icono="id-card" aria-haspopup="dialog" onClick={() => setVerFicha(true)}>Ver ficha</Boton>}
            {!ancha && (d.pendiente || agendar) && <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones de la conversación" className="flex-none! pointer-coarse:size-12" onClick={(e) => abrirMenu(e.currentTarget, [
              ...(agendar ? [{ ico: 'calendar-plus', txt: 'Agendar cita', fn: () => agendar() }] : []), ...(d.pendiente ? [{ ico: 'circle-check', txt: 'Marcar atendida', fn: () => void hacer('atendida') }] : [])])} />}
          </div>
        </header>
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-4 text-sm text-muted-foreground">
          <p role="status" className="m-0 flex min-w-0 flex-1 basis-40 items-center gap-2"><Icono n={d.estado === 'auto' ? 'headset' : 'user-round'} className="size-4 flex-none" /> {quienLleva(d)}</p>
          {d.urgente && d.pendiente && <Insignia tono="peligro" icono="siren">Urgente</Insignia>}
          <Espera c={d} limite={lista?.limite ?? 30} />
          {d.ia.resumir && !resumen && <Boton tamano="sm" variante="ghost" icono="sparkles" className="pointer-coarse:min-h-12" ocupado={ocupado === 'resumir'} onClick={() => void resumir()}>Resumir</Boton>}
        </div>
        {resumen && <div className="border-b border-border p-4" aria-live="polite"><Aviso tono="info" icono="sparkles" titulo="Resumen de la IA" accion={<Boton tamano="sm" variante="ghost" aria-label="Cerrar el resumen" className="pointer-coarse:min-h-12" onClick={() => setResumen(null)}>Cerrar</Boton>}>
          <ul className="m-0 flex list-disc flex-col gap-1 pl-4">{resumen.map((r) => <li key={r}>{r}</li>)}</ul></Aviso></div>}
        <div ref={zona} className="max-h-112 min-h-64 overflow-y-auto overscroll-contain p-4 scroll-oculto" role="log" aria-label="Mensajes" tabIndex={0}><Mensajes d={d} /></div>
        <Contestar d={d} ver={ver} enfocar={porCanal} />
      </Card>
      {ancha && <Card className="min-w-0 self-start p-4" role="region" aria-label="Ficha del paciente">{ficha}</Card>}
      {!ancha && <Panel abierto={verFicha} onCerrar={() => setVerFicha(false)} sinAvisoCambios nombre={nombreDe(d)} meta={NOMBRE_CHAT[d.canal]}>{ficha}</Panel>}
    </>
  );
}
