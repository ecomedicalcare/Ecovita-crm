import { lazy, Suspense, useDeferredValue, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { VistaChat } from '@ecovita/shared';
import { Boton, CabeceraPagina, Pagina, PestanasGoo, useMedia } from '@/kit';
import { Vacio } from '@/components/ecognia/Vacio';
import { Card } from '@/components/ui/card';
import { useConsulta, useVista } from '@/lib/consulta';
import { cn } from '@/lib/utils';
import * as api from './api';
import { Chat } from './Chat';
import { ListaChats } from './ListaChats';
import { useNovedades } from './useNovedades';

const Semana = lazy(() => import('./Semana').then((m) => ({ default: m.Semana })));
const VISTAS: [VistaChat, string, string][] = [['pendientes', 'Por contestar', 'clock'], ['mias', 'Mías', 'user-round'], ['sin_asignar', 'Sin asignar', 'inbox'], ['todas', 'Todas', 'messages-square']];

/**
 * Conversaciones (eco-8b, Carlos 26-dic-2026): lo que los pacientes escriben por WhatsApp e Instagram. La recepcionista contesta;
 * aquí se lee, se sigue la conversación y se le devuelve. Ronda 3 (1-ene-2027): en pantalla grande, tres columnas (lista,
 * conversación y ficha del paciente); en el celular se ve la lista o la conversación (`?ver=`), no las dos.
 */
export function PaginaConversaciones() {
  const [sp, setSp] = useSearchParams(), abierta = Number(sp.get('ver')) || 0, [semana, setSemana] = useState(false);
  const [f, setF] = useVista<api.Filtros>('conversaciones', api.INICIO), q = useDeferredValue(f.q);
  const clave = api.claveLista({ ...f, q });
  const { datos: d, error, recargar } = useConsulta(clave, () => api.listar(clave), { mantener: true, cadaMs: 30_000 });
  const ancha = useMedia('(width >= 80rem)');
  useNovedades();
  const ver = (id: number) => setSp(id ? { ver: String(id) } : {}, { replace: !!abierta && !!id });
  return (
    <Pagina>
      <CabeceraPagina icono="messages-square" titulo="Conversaciones" clase={cn(abierta && 'max-lg:hidden!')} sub="Lo que tus pacientes escriben por WhatsApp e Instagram. La recepcionista contesta y tú sigues cuando haga falta."
        acciones={<Boton icono="chart-column" className="pointer-coarse:min-h-12" onClick={() => setSemana(true)}>Cifras de la semana</Boton>} />
      <PestanasGoo etiqueta="Qué conversaciones ver" controla="lista-chats" className={cn(abierta && 'max-lg:hidden!')} activa={f.ver} onCambiar={(v) => setF({ ...f, ver: v as VistaChat, pagina: 1 })}
        pestanas={VISTAS.map(([valor, etiqueta, icono]) => ({ valor, etiqueta, icono, contador: valor !== 'todas' && d?.cuentas[valor] ? d.cuentas[valor] : undefined }))} />
      <div className="grid min-w-0 gap-6 lg:grid-cols-3 xl:grid-cols-4">
        <ListaChats f={f} poner={setF} d={d} error={error} recargar={() => void recargar()} abierta={abierta} ver={ver} className={cn(abierta && 'max-lg:hidden')} />
        {abierta ? <Chat key={abierta} id={abierta} lista={d} ancha={ancha} volver={() => ver(0)} />
          : <Card className="min-w-0 self-start p-6 max-lg:hidden lg:col-span-2 xl:col-span-3"><Vacio icono="message-circle" titulo="Elige una conversación" detalle="Aquí se lee completa y se contesta." /></Card>}
      </div>
      {semana && <Suspense fallback={null}><Semana onCerrar={() => setSemana(false)} /></Suspense>}
    </Pagina>
  );
}
