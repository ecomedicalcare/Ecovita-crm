import type { EvalFila } from '@ecovita/shared';
import { Anillo, Icono, fecha, nf } from '@/kit';
import { POR_VENCER } from './util';

/** Vigencia: días que quedan de las finalizadas; en borrador, los días que contará al finalizar. */
export function Vigencia({ e }: { e: Pick<EvalFila, 'estado' | 'fecha_vencimiento' | 'dias_restantes' | 'dias_vigencia'> }) {
  if (e.estado === 'finalizado' && e.fecha_vencimiento && e.dias_restantes !== null) {
    const dias = e.dias_restantes, total = Math.max(1, e.dias_vigencia || 90), vencida = dias < 0;
    return (
      <Anillo tono={vencida ? 'peligro' : dias <= POR_VENCER ? 'aviso' : 'ok'} pct={vencida ? 100 : Math.max(4, Math.min(100, Math.round((dias / total) * 100)))}
        ayuda={`Vigencia de ${nf(total)} días · vence el ${fecha(e.fecha_vencimiento)}`}
        centro={vencida ? <Icono n="calendar-x-2" /> : dias === 0 ? 'hoy' : nf(dias)}
        titulo={vencida ? 'Vencida' : dias === 0 ? 'Vence hoy' : `${nf(dias)} día${dias === 1 ? '' : 's'}`}
        detalle={`${vencida ? 'desde el' : 'hasta el'} ${fecha(e.fecha_vencimiento)}`} />
    );
  }
  if (e.estado === 'borrador' && (e.dias_vigencia ?? 0) > 0)
    return <Anillo tono="neutro" pct={0} ayuda="La vigencia empieza a contar al finalizar" centro={<Icono n="timer" />} titulo={`${nf(e.dias_vigencia)} días`} detalle="al finalizar" />;
  return <span className="text-muted-foreground"><span aria-hidden="true">—</span><span className="sr-only">Sin vigencia</span></span>;
}
