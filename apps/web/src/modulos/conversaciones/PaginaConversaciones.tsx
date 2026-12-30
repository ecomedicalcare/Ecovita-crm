import { useDeferredValue } from 'react';
import { useSearchParams } from 'react-router-dom';
import { NOMBRE_CHAT } from '@ecovita/shared';
import { Alternar, BotonEnlace, CabeceraPagina, Pagina, Paginacion } from '@/kit';
import { BarraLista, Buscador } from '@/kit/Lista';
import { Vacio } from '@/components/ecognia/Vacio';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useConsulta, useVista } from '@/lib/consulta';
import { cn } from '@/lib/utils';
import * as api from './api';
import { Chat } from './Chat';
import { FilaChat } from './FilaChat';

/**
 * Conversaciones (eco-8b, Carlos 26-dic-2026): lo que los pacientes escriben por WhatsApp e Instagram. La recepcionista contesta;
 * aquí se lee, se sigue la conversación y se le devuelve. En el celular se ve la lista o la conversación (`?ver=`), no las dos.
 */
export function PaginaConversaciones() {
  const [sp, setSp] = useSearchParams(), abierta = Number(sp.get('ver')) || 0;
  const [f, setF] = useVista<api.Filtros>('conversaciones', api.INICIO), q = useDeferredValue(f.q);
  const clave = api.claveLista({ ...f, q });
  const { datos: d, error, recargar } = useConsulta(clave, () => api.listar(clave), { mantener: true, cadaMs: 15_000 });
  const ver = (id: number) => setSp(id ? { ver: String(id) } : {}, { replace: !!abierta && !!id });
  const encendidos = d?.encendidos ?? [];
  return (
    <Pagina>
      <CabeceraPagina icono="messages-square" titulo="Conversaciones" clase={cn(abierta && 'max-lg:hidden!')} sub="Lo que tus pacientes escriben por WhatsApp e Instagram. La recepcionista contesta y tú sigues cuando haga falta." />
      <div className="grid min-w-0 gap-6 lg:grid-cols-3">
        <Card className={cn('min-w-0 gap-0 self-start overflow-hidden p-0', abierta && 'max-lg:hidden')} role="region" aria-label="Lista de conversaciones">
          <BarraLista etiqueta="Buscar conversaciones" clase="gap-2 p-4">
            <Alternar className="max-sm:w-fit! max-sm:basis-auto!" etiqueta="Qué conversaciones ver" valor={f.ver} onCambiar={(v) => setF({ ...f, ver: v as api.Filtros['ver'], pagina: 1 })}
              opciones={[{ valor: 'pendientes', etiqueta: `Por contestar${d?.pendientes ? ` ${d.pendientes}` : ''}` }, { valor: 'todas', etiqueta: 'Todas' }]} />
            {encendidos.length > 1 && <Alternar className="max-sm:w-fit! max-sm:basis-auto!" etiqueta="Canal" valor={f.canal ?? ''} onCambiar={(v) => setF({ ...f, canal: v as api.Filtros['canal'], pagina: 1 })}
              opciones={[{ valor: '', etiqueta: 'Todos' }, ...encendidos.map((c) => ({ valor: c, etiqueta: NOMBRE_CHAT[c] }))]} />}
            <Buscador valor={f.q} onCambiar={(v) => setF({ ...f, q: v, pagina: 1 })} placeholder="Nombre o teléfono" etiqueta="Buscar por nombre o teléfono" clase="w-full basis-full" />
          </BarraLista>
          {!d ? (error ? <Vacio caso="error" titulo="No se pudieron cargar las conversaciones" detalle={error} onReintentar={recargar} />
            : <div className="flex flex-col gap-2 p-4" aria-busy="true">{[0, 1, 2, 3].map((x) => <Skeleton key={x} className="h-16" />)}</div>)
            : d.filas.length ? <ul className="m-0 list-none divide-y divide-border border-t border-border p-0">{d.filas.map((c) => <FilaChat key={c.id} c={c} abierta={c.id === abierta} abrir={() => ver(c.id)} />)}</ul>
              : f.q ? <Vacio caso="sinResultados" titulo="Nadie con ese nombre o teléfono" onLimpiar={() => setF({ ...f, q: '' })} />
                : f.ver === 'pendientes' && encendidos.length ? <Vacio icono="circle-check" titulo="Nadie espera respuesta" detalle="Cuando un paciente pida hablar con la clínica, aparece aquí." />
                  : encendidos.length ? <Vacio icono="messages-square" titulo="Todavía no han escrito" detalle={`La recepcionista está atenta por ${encendidos.map((c) => NOMBRE_CHAT[c]).join(' e ')}.`} />
                    : <Vacio icono="messages-square" titulo="WhatsApp e Instagram están apagados" detalle="El superadministrador los conecta en Configuraciones, Asistente IA, Recepcionista." accion={<BotonEnlace href="/configuracion/inteligencia?s=asistente">Abrir Configuraciones</BotonEnlace>} />}
          {d && d.paginas > 1 && <Paginacion pagina={d.pagina} paginas={d.paginas} total={d.total} desde={(d.pagina - 1) * 25 + 1} hasta={(d.pagina - 1) * 25 + d.filas.length} onIr={(n) => setF({ ...f, pagina: n })} />}
        </Card>
        <div className={cn('min-w-0 lg:col-span-2', !abierta && 'max-lg:hidden')}>
          {abierta ? <Chat key={abierta} id={abierta} volver={() => ver(0)} /> : <Card className="p-6"><Vacio icono="message-circle" titulo="Elige una conversación" detalle="Aquí se lee completa y se contesta." /></Card>}
        </div>
      </div>
    </Pagina>
  );
}
