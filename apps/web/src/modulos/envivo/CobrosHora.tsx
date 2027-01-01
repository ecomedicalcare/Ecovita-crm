import type { EnVivo } from '@ecovita/shared';
import { horaCorta, money, moneyCorto, nf } from '@/kit';
import { BarrasEstado, TarjetaGrafica } from '@/kit/graficas';
import { DIA_SEMANA } from './clases';
import { METODO } from './Bloques';

/**
 * Cobros por hora (1-ene-2027): la barra de hoy con la sombra de la misma hora del mismo día de la semana pasada, para
 * ver de un vistazo si el día va flojo o fuerte y a qué hora entra el dinero. Debajo, cuánto entró por cada método.
 */
export function CobrosHora({ c, uid }: { c: NonNullable<EnVivo['cobros']>; uid: number }) {
  const dia = DIA_SEMANA();
  return (
    <TarjetaGrafica clave={`envivo:${uid}:cobros-hora`} titulo="Cobros por hora" icono="banknote" sub={`Hoy frente al ${dia} pasado (la sombra de cada barra)`}>
      {(vista, giro) => <>
        <BarrasEstado vista={vista} giro={giro} etiqueta="Cobros por hora" etiquetaPico="Hora fuerte" formato={(v) => money(v)}
          datos={c.horas.map((h) => ({ clave: String(h.h), etiqueta: horaCorta(h.h).replace(' ', ''), valor: h.hoy, previo: h.antes,
            desglose: h.antes ? [{ n: `El ${dia} pasado`, v: h.antes }] : undefined }))} />
        {c.metodos.length > 0 && (
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0" aria-label="Cobrado por método">
            {c.metodos.map((m) => (
              <li key={m.metodo} className="flex min-w-0 flex-1 basis-32 flex-col gap-1 rounded-xl bg-muted/50 px-3 py-2">
                <span className="text-xs text-muted-foreground">{METODO[m.metodo] ?? m.metodo} · {nf(m.cobros)} {m.cobros === 1 ? 'cobro' : 'cobros'}</span>
                <b className="text-base font-extrabold tabular-nums text-foreground" title={money(m.total)}>{moneyCorto(m.total)}</b>
              </li>))}
          </ul>)}
      </>}
    </TarjetaGrafica>
  );
}
