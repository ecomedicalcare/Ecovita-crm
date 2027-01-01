import { CANALES_CHAT, NOMBRE_CHAT, esSuperAdmin, nombrarCanales, type FilaConversacion, type ListaConversaciones } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import { Alternar, BotonEnlace, Paginacion } from '@/kit';
import { BarraLista, Buscador } from '@/kit/Lista';
import { Seleccion } from '@/components/ecognia/Campos';
import { Chip } from '@/components/ecognia/Chips';
import { Vacio } from '@/components/ecognia/Vacio';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import type { Filtros } from './api';
import { FilaChat } from './FilaChat';

interface Props { f: Filtros; poner: (f: Filtros) => void; d?: ListaConversaciones; error?: string | null; recargar: () => void; abierta: number; ver: (id: number) => void; className?: string }

function Nada({ f, poner, d }: Pick<Props, 'f' | 'poner'> & { d: ListaConversaciones }) {
  const canales = nombrarCanales(d.encendidos), { usuario } = useAuth();
  if (f.q || f.etiqueta || f.canal) return <Vacio caso="sinResultados" titulo={f.q ? 'Nadie con ese nombre, teléfono o mensaje' : 'Ninguna con ese filtro'} onLimpiar={() => poner({ ...f, q: '', etiqueta: '', canal: '', pagina: 1 })} />;
  if (!d.encendidos.length && !d.cuentas.todas) return <Vacio icono="messages-square" titulo={`${nombrarCanales(CANALES_CHAT)} están apagados`} detalle="El superadministrador los conecta en Comunicación, Canales." accion={esSuperAdmin(usuario?.rol) && <BotonEnlace href="/comunicacion?s=canales">Abrir Canales</BotonEnlace>} />;
  if (f.ver === 'pendientes') return <Vacio icono="circle-check" titulo="Nadie espera respuesta" detalle="Cuando un paciente pida hablar con la clínica, aparece aquí." />;
  if (f.ver === 'mias') return <Vacio icono="user-round" titulo="No tienes conversaciones" detalle="Aquí salen las que contestas tú y las que te asignen." />;
  if (f.ver === 'sin_asignar') return <Vacio icono="circle-check" titulo="Todas tienen a alguien" detalle="Las que esperan a la clínica y no son de nadie aparecen aquí." />;
  return <Vacio icono="messages-square" titulo="Todavía no han escrito" detalle={canales ? `La recepcionista está atenta por ${canales}.` : undefined} />;
}

/** La lista: buscar en nombres, teléfonos y mensajes, filtrar por canal o etiqueta, y las urgencias siempre arriba y aparte. */
export function ListaChats({ f, poner, d, error, recargar, abierta, ver, className }: Props) {
  const encendidos = d?.encendidos ?? [], tags = (d?.etiquetas ?? []).filter((e) => e.n || e.nombre === f.etiqueta);
  const filas = d?.filas ?? [], urgentes = filas.filter((c) => c.urgente && c.pendiente), resto = filas.filter((c) => !(c.urgente && c.pendiente));
  // «Todos» y tres canales ya no caben en un Alternar
  const canal = { valor: f.canal ?? '', onCambiar: (v: string) => poner({ ...f, canal: v as Filtros['canal'], pagina: 1 }), opciones: [{ valor: '', etiqueta: encendidos.length > 2 ? 'Todos los canales' : 'Todos' }, ...encendidos.map((c) => ({ valor: c as string, etiqueta: NOMBRE_CHAT[c] }))] };
  const grupo = (l: FilaConversacion[], etiqueta: string) => (
    <ul aria-label={etiqueta} className="m-0 list-none divide-y divide-border border-t border-border p-0">
      {l.map((c) => <FilaChat key={c.id} c={c} abierta={c.id === abierta} limite={d!.limite} yo={d!.yo} abrir={() => ver(c.id)} />)}
    </ul>
  );
  const rotulo = 'm-0 border-t border-border bg-muted/50 px-4 py-2 text-xs font-semibold text-muted-foreground';
  return (
    <Card id="lista-chats" className={cn('min-w-0 gap-0 self-start overflow-hidden p-0', className)} role="region" aria-label="Lista de conversaciones">
      <BarraLista etiqueta="Buscar y filtrar conversaciones" clase="gap-2 p-4">
        <Buscador valor={f.q} onCambiar={(q) => poner({ ...f, q, pagina: 1 })} placeholder="Nombre, teléfono o mensaje" etiqueta="Buscar por nombre, teléfono o mensaje" clase="w-full basis-full" />
        {encendidos.length === 2 && <Alternar className="max-sm:w-fit! max-sm:basis-auto!" etiqueta="Canal" {...canal} />}
        {encendidos.length > 2 && <Seleccion aria-label="Canal" className="w-full" {...canal} />}
        {!!tags.length && <div role="group" aria-label="Filtrar por etiqueta" className="flex w-full flex-wrap gap-2">
          {tags.map((e) => <Chip key={e.nombre} amplio contador={e.n} seleccionado={f.etiqueta === e.nombre} onClick={() => poner({ ...f, etiqueta: f.etiqueta === e.nombre ? '' : e.nombre, pagina: 1 })}>{e.nombre}</Chip>)}
        </div>}
      </BarraLista>
      {!d ? (error ? <Vacio caso="error" titulo="No se pudieron cargar las conversaciones" detalle={error} onReintentar={recargar} />
        : <div className="flex flex-col gap-2 p-4" aria-busy="true">{[0, 1, 2, 3].map((x) => <Skeleton key={x} className="h-24" />)}</div>)
        : !filas.length ? <Nada f={f} poner={poner} d={d} />
          : urgentes.length ? <><h2 className={cn(rotulo, 'text-destructive-texto')}>Urgentes</h2>{grupo(urgentes, 'Urgentes')}{!!resto.length && <><h2 className={rotulo}>Las demás</h2>{grupo(resto, 'Las demás')}</>}</>
            : grupo(filas, 'Conversaciones')}
      {d && d.paginas > 1 && <Paginacion estrecha pagina={d.pagina} paginas={d.paginas} total={d.total} desde={(d.pagina - 1) * 25 + 1} hasta={(d.pagina - 1) * 25 + d.filas.length} onIr={(n) => poner({ ...f, pagina: n })} />}
    </Card>
  );
}
