import { CajaIcono } from '@/components/ecognia/Insignias';
import { Apilado, Boton, BotonIcono, Cargando, Panel, Tarjeta, Vacio, nf } from '@/kit';
import { cn } from '@/lib/utils';
import { MONTO, TEXTO } from './clases';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/**
 * fin-9e · Antigüedad de lo que deben las ARS: por ARS, en tramos de 0–30, 31–60, 61–90 y más de 90 días. Suma los reclamos que
 * aún no se le reclamaron (por la fecha del servicio) y los lotes emitidos o enviados que no ha pagado (por la fecha del lote).
 */
const TRAMOS = [['t0', '0–30 días'], ['t30', '31–60 días'], ['t60', '61–90 días'], ['t90', 'Más de 90']] as const;
const rd = (n: number) => (n ? `RD$ ${nf(n, 2)}` : '—');

export function Antiguedad({ abierto, onCerrar, onLotes }: { abierto: boolean; onCerrar: () => void; onLotes: () => void }) {
  const { datos: d, error, recargar } = useConsulta(api.claveAntiguedad, api.antiguedad, { activa: abierto });
  const suma = (k: keyof api.TramoArs) => (d ?? []).reduce((s, x) => s + Number(x[k]), 0);
  return (
    <Panel abierto={abierto} onCerrar={onCerrar} antetitulo="Seguros (ARS)" iconoAntetitulo="shield-plus" nombre="Antigüedad por ARS" ancho
      meta={<small>Lo que debe cada ARS según los días que lleva pendiente.</small>}>
      {error && !d ? <Vacio error icono="circle-x" titulo="No se pudo cargar" detalle={String(error)} extra={<Boton tamano="sm" variante="soft" icono="rotate-ccw" onClick={recargar}>Reintentar</Boton>} />
        : !d ? <Cargando n={3} />
          : !d.length ? <Vacio icono="circle-check" titulo="Ninguna ARS debe nada" detalle="Aquí aparece lo cubierto en las citas completadas hasta que la ARS lo pague." />
            : <Apilado>
              <dl className="m-0 grid grid-cols-sg-cifras gap-2">{TRAMOS.map(([k, t]) => (
                <Tarjeta key={k} clase="gap-1 p-4"><dt className="text-xs text-muted-foreground">{t}</dt>
                  <dd className={cn('m-0 text-base font-bold wrap-anywhere', MONTO, k === 't90' && suma(k) > 0 && 'text-destructive-texto')}>{rd(suma(k))}</dd></Tarjeta>))}</dl>
              <ul className="m-0 grid list-none gap-2 p-0" aria-label="Antigüedad por ARS">{d.map((x) => (
                <li key={x.ars_id}><Tarjeta clase="gap-4 p-4">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2"><CajaIcono icono="shield-plus" />
                    <span className={cn(TEXTO, 'basis-40')}><b>{x.ars}</b><small>{x.por_reclamar ? `Sin reclamar RD$ ${nf(x.por_reclamar, 2)}` : 'Todo reclamado'}{x.reclamado ? ` · en lotes RD$ ${nf(x.reclamado, 2)}` : ''}</small></span>
                    <b className={cn(MONTO, 'text-base text-foreground')}>RD$ {nf(x.total, 2)}</b>
                    <BotonIcono icono="files" etiqueta="Ver las reclamaciones" onClick={onLotes} /></div>
                  <dl className="m-0 grid grid-cols-sg-tramos gap-2">{TRAMOS.map(([k, t]) => (
                    <div key={k} className="grid gap-2 rounded-md bg-primary/6 p-4"><dt className="text-xs text-muted-foreground">{t}</dt>
                      <dd className={cn('m-0 font-bold wrap-anywhere', MONTO, k === 't90' && x[k] ? 'text-destructive-texto' : 'text-foreground')}>{rd(x[k])}</dd></div>))}</dl>
                </Tarjeta></li>))}</ul>
            </Apilado>}
    </Panel>
  );
}
