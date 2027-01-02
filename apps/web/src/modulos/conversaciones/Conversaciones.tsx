import { lazy, Suspense, useDeferredValue, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { DetalleConversacion, VistaChat } from '@ecovita/shared';
import { Boton, toast, useMedia } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { Vacio } from '@/components/ecognia/Vacio';
import { Card } from '@/components/ui/card';
import { useConsulta, useVista } from '@/lib/consulta';
import { cn } from '@/lib/utils';
import * as api from './api';
import { Chat } from './Chat';
import { ListaChats } from './ListaChats';
import { useNovedades } from './useNovedades';

const Agendar = lazy(() => import('./Agendar').then((m) => ({ default: m.Agendar })));
const Semana = lazy(() => import('./Semana').then((m) => ({ default: m.Semana })));
const VISTAS: [VistaChat, string, string][] = [['pendientes', 'Por contestar', 'clock'], ['mias', 'Mías', 'user-round'], ['sin_asignar', 'Sin asignar', 'inbox'], ['todas', 'Todas', 'messages-square']];

/**
 * Comunicación › Conversaciones (eco-8b, Carlos 26-dic-2026): lo que los pacientes escriben por WhatsApp, Instagram y Messenger. La
 * recepcionista contesta; aquí se lee, se sigue la conversación y se le devuelve. En pantalla grande, tres columnas (lista, conversación
 * y ficha del paciente); en el celular se ve la lista o la conversación (`?ver=`), no las dos. Cuáles ver son filtros y no pestañas: las
 * pestañas de arriba son las del módulo (ronda 2 de Comunicación, 1-ene-2027).
 */
export function Conversaciones() {
  const [sp, setSp] = useSearchParams(), abierta = Number(sp.get('ver')) || 0, [semana, setSemana] = useState(false), [porCanal, setPorCanal] = useState(false);
  // Vive aquí y no en la conversación: pasar a otra no borra la cita a medio llenar
  const [cita, setCita] = useState<{ d: DetalleConversacion; paciente?: number } | null>(null);
  const agendarle = (d: DetalleConversacion, paciente?: number) => (cita ? toast('warn', 'Ya hay una cita abierta al lado. Guárdala o ciérrala primero.') : setCita({ d, paciente }));
  const [f, setF] = useVista<api.Filtros>('conversaciones', api.INICIO), q = useDeferredValue(f.q);
  const clave = api.claveLista({ ...f, q });
  const { datos: d, error, recargar } = useConsulta(clave, () => api.listar(clave), { mantener: true, cadaMs: 30_000 });
  const ancha = useMedia('(width >= 80rem)');
  useNovedades();
  const ver = (id: number, canal = false) => { setPorCanal(canal); setSp((x) => { if (id) x.set('ver', String(id)); else x.delete('ver'); return x; }, { replace: !!abierta && !!id }); };
  return (
    <>
      <div className={cn('flex flex-wrap items-center justify-between gap-x-2 gap-y-4', abierta && 'max-lg:hidden')}>
        <div role="group" aria-label="Qué conversaciones ver" className="flex flex-wrap gap-2">
          {VISTAS.map(([v, t, icono]) => <Chip key={v} aria-controls="lista-chats" icono={icono} seleccionado={f.ver === v} contador={v === 'todas' ? undefined : d ? d.cuentas[v] || undefined : undefined} onClick={() => setF({ ...f, ver: v, pagina: 1 })}>{t}</Chip>)}
        </div>
        <Boton icono="chart-column" className="max-sm:w-full pointer-coarse:min-h-12" onClick={() => setSemana(true)}>Cifras de la semana</Boton>
      </div>
      <div data-cfg-sucio={cita ? '' : undefined} className="grid min-w-0 gap-6 lg:grid-cols-3 xl:grid-cols-4">
        <ListaChats f={f} poner={setF} d={d} error={error} recargar={() => void recargar()} abierta={abierta} ver={ver} className={cn(abierta && 'max-lg:hidden')} />
        {abierta ? <Chat key={abierta} id={abierta} lista={d} ancha={ancha} cita={!!cita} agendarle={agendarle} volver={() => ver(0)} ver={(id) => ver(id, true)} porCanal={porCanal} />
          : <Card className="min-w-0 self-start p-6 max-lg:hidden lg:col-span-2 xl:col-span-3"><Vacio icono="message-circle" titulo="Elige una conversación" detalle="Aquí se lee completa y se contesta." /></Card>}
      </div>
      {cita && <Suspense fallback={null}><Agendar d={cita.d} paciente={cita.paciente} onCerrar={() => setCita(null)} /></Suspense>}
      {semana && <Suspense fallback={null}><Semana onCerrar={() => setSemana(false)} /></Suspense>}
    </>
  );
}
