import { ESTADO_SEC, formatoNcf, type NcfSecuencia } from '@ecovita/shared';
import { BotonIcono, Celda, CeldaAcciones, CeldaPrincipal, Codigo, Fila, Tabla, Vacio, confirmar, nf, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { BARRA_USO, SERIE, TONO, tonoUso } from '../clases';
import * as api from '../api';

/** Lista de secuencias (tab «NCF» del CRM): rango, emitidos, disponibles con barra, próximo número, vence, estado y acciones. */
const fd = (f: string | null) => (f ? new Date(`${f}T12:00`).toLocaleDateString('es-DO', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Sin vencimiento');

export function Secuencias({ lista, editar, anular, recargar }: { lista: NcfSecuencia[]; editar: (x: NcfSecuencia) => void; anular: (x: NcfSecuencia) => void; recargar: () => void }) {
  const accion = async (x: NcfSecuencia, a: 'alternar' | 'eliminar') => {
    // Pausar se pide confirmar: guarda al instante y la serie deja de emitir (BTN-03)
    if (a === 'alternar' && x.activo && !(await confirmar({ title: `¿Pausar la secuencia ${x.serie}?`, text: 'No se emiten comprobantes de esta serie hasta que la actives otra vez.', icon: 'warning', confirmButtonText: 'Pausar' })).isConfirmed) return;
    if (a === 'eliminar' && !(await confirmar({ title: `¿Eliminar la secuencia ${x.serie}?`, text: 'Solo se puede porque nunca se usó.', icon: 'warning', confirmButtonText: 'Eliminar' })).isConfirmed) return;
    try { toast('ok', (await api.accionNcf(x.id, a)).mensaje); recargar(); } catch (e) { toast('error', (e as Error).message); }
  };
  if (!lista.length) return <Vacio icono="receipt-text" titulo="Sin secuencias" detalle="Agrega la primera con el rango que te autorizó la DGII (Oficina Virtual › Solicitud de comprobantes)." />;
  return (
    <Tabla etiqueta="Secuencias de comprobantes" cols="minmax(15rem, 2.3fr) minmax(9rem, 1.2fr) minmax(8rem, .9fr) minmax(7rem, .8fr) minmax(6rem, .6fr) 9.5rem"
      cabeceras={['Secuencia', 'Uso', 'Próximo', 'Vence', 'Estado']}>
      {lista.map((x) => {
        const total = x.hasta - x.desde + 1, pct = Math.min(100, (x.emitidos / total) * 100), [et, tono] = ESTADO_SEC[x.estado];
        return (
          <Fila key={x.id} clase={cn(!x.activo && 'opacity-60')}>
            <CeldaPrincipal inicio={<span className={SERIE}>{x.serie}</span>} nombre={x.tipo_nombre}
              detalle={<span className="flex flex-wrap items-center gap-1"><Codigo clase="wrap-anywhere">{formatoNcf(x.serie, x.desde)}</Codigo> → <Codigo clase="wrap-anywhere">{formatoNcf(x.serie, x.hasta)}</Codigo>
                {x.autorizacion && <small className="text-xs text-muted-foreground">Aut. {x.autorizacion}</small>}</span>} />
            <Celda etiqueta="Uso"><b>{nf(x.emitidos)} de {nf(total)}</b>
              <span className={BARRA_USO}><i className={cn('block h-full rounded-full', tonoUso(pct))} style={{ width: `${pct}%` }} /></span><small className="text-xs text-muted-foreground">{nf(x.disponibles)} disponibles</small></Celda>
            <Celda etiqueta="Próximo">{x.proximo ? <Codigo clase="wrap-anywhere">{x.proximo}</Codigo> : <small>—</small>}</Celda>
            <Celda etiqueta="Vence"><b className={cn(x.estado === 'vencida' && 'text-destructive-texto')}>{fd(x.vence_el)}</b></Celda>
            <Celda etiqueta="Estado"><Insignia tono={TONO[tono] ?? 'neutro'}>{et}</Insignia></Celda>
            <CeldaAcciones>
              <BotonIcono icono={x.activo ? 'pause' : 'play'} etiqueta={x.activo ? 'Pausar' : 'Activar'} onClick={() => void accion(x, 'alternar')} />
              <BotonIcono icono="ban" etiqueta="Anular comprobantes" onClick={() => anular(x)} />
              <BotonIcono icono="pencil" etiqueta="Editar" onClick={() => editar(x)} />
              <BotonIcono icono="trash-2" etiqueta="Eliminar" tono="danger" disabled={x.emitidos > 0} onClick={() => void accion(x, 'eliminar')} />
            </CeldaAcciones>
          </Fila>);
      })}
    </Tabla>
  );
}
