import type { EstudioPacs, OpcionesPacs } from '@ecovita/shared';
import { BotonEnlace, Icono, Vacio, fechaHora } from '@/kit';
import { cn } from '@/lib/utils';
import * as api from '../api';
import { SeccionPacs } from '../comun/Bloques';
import { CAJA_TEXTO, SUB } from '../comun/clases';
import { nombreMed } from '../comun/piezas';

/**
 * Resumen del informe radiológico en el estudio: impresión diagnóstica, quién firma y cuándo. Sin informe, «Crear
 * informe» va como acción secundaria: la principal es la de la cabecera (una sola por pantalla).
 */
export function InformeResumen({ e, op }: { e: EstudioPacs; op: OpcionesPacs }) {
  const inf = e.informe, fin = inf?.estado === 'final';
  return (
    <SeccionPacs titulo="Informe radiológico" icono="clipboard-list">
      {inf && inf.conclusion ? <>
        <div className="grid gap-2"><span className={SUB}>Impresión diagnóstica</span><p className={CAJA_TEXTO}>{inf.conclusion}</p></div>
        {inf.firmante && <div className="flex items-center gap-2">
          <span className={cn('[&>svg]:size-5', fin ? 'text-ok-texto' : 'text-muted-foreground')}><Icono n={fin ? 'badge-check' : 'user-round'} /></span>
          <div className="grid"><b className="text-sm font-semibold">{nombreMed(inf.firmante, inf.firmante_sexo)}</b>{fin && inf.firmado && <small className={SUB}>Firmado el {fechaHora(inf.firmado)}</small>}</div>
        </div>}
      </> : inf ? <p className="m-0 text-sm text-muted-foreground">El informe está en borrador y todavía no tiene impresión diagnóstica.</p>
        : <Vacio icono="clipboard-list" titulo="Informe pendiente" detalle="Este estudio todavía no tiene informe radiológico."
          extra={op.perm.informar && e.estado !== 'cancelado' ? <BotonEnlace variante="soft" tamano="sm" icono="signature" href={api.rutas.informe(e.id)}>Crear informe</BotonEnlace> : undefined} />}
    </SeccionPacs>
  );
}
