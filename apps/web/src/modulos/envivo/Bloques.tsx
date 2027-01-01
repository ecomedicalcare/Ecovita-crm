import { useEffect, useState } from 'react';
import type { EnVivo } from '@ecovita/shared';
import { Insignia } from '@/components/ecognia/Insignias';
import { Celda, CeldaPrincipal, Fila, Icono, Tabla, Tarjeta, Vacio, money, nf } from '@/kit';
import { cn } from '@/lib/utils';
import { H } from './clases';

/**
 * Bloques de «En vivo»: cobros, excepciones, caja y asistencia. Tablas del kit (en el celular cada fila es una tarjeta);
 * nada de colores fijos: el acento sigue a Personalizar y solo los estados usan los tonos semánticos.
 */
export const METODO: Record<string, string> = { efectivo: 'Efectivo', tarjeta: 'Tarjeta', transferencia: 'Transferencia', cheque: 'Cheque', seguro: 'Seguro médico', otro: 'Otro' };

/**
 * Los cobros que llegaron después de abrir la pantalla: destellan con el acento un momento (1-ene-2027). Los de la
 * primera carga no, para que la pantalla no se encienda entera al entrar.
 */
const NINGUNO = new Set<number>();
function useNuevos(ids: number[]) {
  const clave = ids.join(',');
  const [e, setE] = useState<{ vistos: Set<number>; nuevos: Set<number> } | null>(null);
  useEffect(() => {
    const l = clave ? clave.split(',').map(Number) : [];
    setE((x) => (x ? { vistos: new Set([...x.vistos, ...l]), nuevos: new Set(l.filter((id) => !x.vistos.has(id))) } : { vistos: new Set(l), nuevos: NINGUNO }));
  }, [clave]);
  return e?.nuevos ?? NINGUNO;
}

export function Cobros({ c }: { c: NonNullable<EnVivo['cobros']> }) {
  const nuevos = useNuevos(c.ultimos.map((x) => x.id));
  return (
    <Tarjeta>
      <h2 className={H}><Icono n="banknote" /> Últimos cobros</h2>
      {!c.ultimos.length ? <Vacio icono="banknote" titulo="Aún no hay cobros hoy" detalle="Cada cobro aparece aquí en cuanto se registra." />
        : <Tabla etiqueta="Últimos cobros de hoy" cols="minmax(4rem, .5fr) minmax(10rem, 1.4fr) minmax(7rem, 1fr) minmax(7rem, 1fr)" cabeceras={['Hora', 'Paciente', 'Método', { texto: 'Monto', num: true }]} acciones={false}>
          {c.ultimos.map((x) => (
            <Fila key={x.id} clase={nuevos.has(x.id) ? 'animable:animate-vivo-nuevo' : undefined}>
              <Celda etiqueta="Hora"><b className="tabular-nums">{x.hora}</b></Celda>
              <CeldaPrincipal nombre={x.cliente} detalle={[x.documento, x.cajero && `cobró ${x.cajero}`].filter(Boolean).join(' · ')} />
              <Celda etiqueta="Método"><b>{METODO[x.metodo] ?? x.metodo}</b></Celda>
              <Celda etiqueta="Monto" num><b>{x.moneda === 'DOP' ? money(x.monto) : `${x.moneda} ${x.monto.toFixed(2)}`}</b></Celda>
            </Fila>))}
        </Tabla>}
    </Tarjeta>
  );
}

export function Excepciones({ e }: { e: NonNullable<EnVivo['excepciones']> }) {
  return (
    <Tarjeta>
      <h2 className={H}><Icono n="undo-2" /> Excepciones de hoy</h2>
      {!e.length ? <Vacio icono="circle-check" titulo="Sin anulaciones ni notas de crédito hoy" />
        : <ul className="m-0 grid list-none gap-0 p-0">{e.map((x, i) => (
          <li key={i} className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 border-b border-dashed border-border py-2 last:border-b-0">
            <Insignia tono="aviso">{x.tipo}</Insignia>
            <span className="min-w-0 flex-1 basis-40 text-sm wrap-anywhere text-foreground">{x.detalle || '—'}{x.quien && <small className="block text-xs text-muted-foreground">por {x.quien} · {x.hora}</small>}</span>
            <b className="text-sm tabular-nums">{money(x.monto)}</b>
          </li>))}</ul>}
    </Tarjeta>
  );
}

export function Caja({ t }: { t: NonNullable<EnVivo['caja']> }) {
  return (
    <Tarjeta>
      <h2 className={H}><Icono n="wallet" /> Caja</h2>
      {!t.length ? <Vacio icono="wallet" titulo="No hay turnos de caja abiertos hoy" />
        : <ul className="m-0 grid list-none gap-0 p-0">{t.map((x) => {
          const dif = x.diferencia ?? 0, abierto = x.estado !== 'cerrada';
          return (
            <li key={x.numero} className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 border-b border-dashed border-border py-2 last:border-b-0">
              <span className="min-w-0 flex-1 basis-40 text-sm text-foreground"><b>{x.usuario || '—'}</b><small className="block text-xs text-muted-foreground">{x.numero} · abrió {x.abierta}</small></span>
              <Insignia tono={abierto ? 'info' : dif === 0 ? 'ok' : 'peligro'}>{abierto ? (x.estado === 'abierta' ? 'Abierto' : 'En revisión') : dif === 0 ? 'Cuadró' : `Diferencia ${money(dif)}`}</Insignia>
            </li>);
        })}</ul>}
    </Tarjeta>
  );
}

export function Asistencia({ a }: { a: NonNullable<EnVivo['asistencia']> }) {
  const dentro = a.filter((x) => x.dentro).length;
  return (
    <Tarjeta>
      <div className="grid gap-1">
        <h2 className={H}><Icono n="clock" /> Asistencia de hoy</h2>
        {a.length > 0 && <p className="m-0 text-sm text-muted-foreground"><b className="text-foreground tabular-nums">{nf(dentro)}</b> en el centro · {nf(a.length - dentro)} ya {a.length - dentro === 1 ? 'salió' : 'salieron'}</p>}
      </div>
      {!a.length ? <Vacio icono="clock" titulo="Nadie ha marcado entrada hoy" />
        : <ul className="m-0 grid list-none gap-0 p-0">{a.map((x, i) => (
          <li key={i} className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 border-b border-dashed border-border py-2 last:border-b-0">
            <span className={cn('size-2 flex-none rounded-full', x.dentro ? 'bg-ok' : 'bg-muted-foreground')} aria-hidden="true" />
            <b className="min-w-0 flex-1 basis-40 text-sm wrap-anywhere text-foreground">{x.nombre}</b>
            <span className="text-sm tabular-nums text-muted-foreground">Entró {x.entrada || '—'}{x.salida && ` · salió ${x.salida}`}</span>
            <span className="sr-only">{x.dentro ? 'En el centro' : 'Ya salió'}</span>
          </li>))}</ul>}
    </Tarjeta>
  );
}
