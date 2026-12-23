import { NOMBRE_CAUSA, type DetalleLiquidacion } from '@ecovita/shared';
import { Apilado, Celda, Icono, money, nf, Tabla } from '@/kit';
import { APOYO, TITULO } from '../clases';
import { hoyRD } from '../novedades/comun';
import { dia } from '../textos';
import { Insignia } from '@/components/ecognia/Insignias';

/**
 * Desglose de la liquidación (nom-8, docs/propuesta-nom-salidas.md §5): la causa, la antigüedad y el salario promedio,
 * cada renglón con sus días, su base y su artículo, lo pendiente y los plazos (pago en 10 días y aviso a Trabajo).
 */
const COLS = 'minmax(14rem, 2fr) minmax(5rem, .5fr) minmax(8rem, .8fr) minmax(8rem, .8fr)';

export function DesgloseLiquidacion({ l, pagada }: { l: DetalleLiquidacion; pagada: boolean }) {
  const hoy = hoyRD(), venceP = !pagada && hoy > l.plazos.pago, venceD = !!l.plazos.dgt && !l.plazos.dgtComunicada && hoy > l.plazos.dgt;
  const datos: [string, string][] = [
    ['Causa', NOMBRE_CAUSA[l.causa]], ['Antigüedad', `${l.antiguedad.texto} (desde el ${dia(l.ingreso)})`],
    ['Aviso y último día', `${dia(l.aviso)} · ${dia(l.salida)}`], ['Salario promedio', `${money(l.promedio.mensual)} al mes · ${money(l.promedio.diario)} al día`],
  ];
  return (
    <>
      <Apilado clase="p-4">
        <h3 className="m-0 text-base font-bold">Liquidación de {l.nombre}</h3>
        <dl className="m-0 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {datos.map(([k, v]) => <div key={k} className="flex min-w-0 flex-col gap-2"><dt className={TITULO}>{k}</dt><dd className="m-0 text-sm font-semibold">{v}</dd></div>)}
        </dl>
        <p className={APOYO}>{l.promedio.explica} Motivo: {l.motivo.replace(/\.$/, '')}.{l.causa === 'renuncia' && !l.preavisoDado ? ' No dio el preaviso a la clínica (se anota, no se descuenta).' : ''}</p>
        <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Plazos de la liquidación">
          <li className={`ck-tag ${pagada ? 'ck-tag--ok' : venceP ? 'ck-tag--danger' : 'ck-tag--info'} m-0 self-start whitespace-normal`}>
            <Icono n={pagada ? 'circle-check' : 'calendar-check'} /> {pagada ? 'Pagada.' : `Se paga a más tardar el ${dia(l.plazos.pago)} (CT art. 86).`}</li>
          {l.plazos.dgt && <li className={`ck-tag ${l.plazos.dgtComunicada ? 'ck-tag--ok' : venceD ? 'ck-tag--danger' : 'ck-tag--warn'} m-0 self-start whitespace-normal`}>
            <Icono n="landmark" /> {l.plazos.dgtComunicada ? `Comunicada a Trabajo el ${dia(l.plazos.dgtComunicada)}.` : `Comunícala a Trabajo a más tardar el ${dia(l.plazos.dgt)}.`}</li>}
        </ul>
      </Apilado>
      <Tabla etiqueta={`Desglose de la liquidación de ${l.nombre}`} acciones={false} cols={COLS}
        cabeceras={['Concepto', { texto: 'Días', num: true }, { texto: 'Base diaria', num: true }, { texto: 'Monto', num: true }]}>
        {l.renglones.map((r, i) => (
          <div key={`${r.clave}-${i}`} role="row" className="ck-fila">
            <div className="ck-fila__main ck-fila__t" role="cell"><b>{r.nombre}{r.exento && <Insignia className="ml-2">Exento</Insignia>}</b>
              <small className="whitespace-normal">{r.explica}{r.articulo && ` (${r.articulo})`}</small></div>
            <Celda etiqueta="Días" num><span>{r.dias === null ? '—' : nf(r.dias)}</span></Celda>
            <Celda etiqueta="Base diaria" num><span>{r.base === null ? '—' : money(r.base)}</span></Celda>
            <Celda etiqueta="Monto" num><b>{money(r.monto)}</b></Celda>
          </div>))}
      </Tabla>
      {(l.referencia || l.pendientes.length > 0) && (
        <Apilado clase="p-4">
          {l.referencia && <p className={APOYO}>Referencia de ley (mutuo acuerdo): preaviso {money(l.referencia.preaviso)} y cesantía {money(l.referencia.cesantia)}.</p>}
          {l.pendientes.map((t) => <p key={t} className={APOYO}>{t}</p>)}
        </Apilado>)}
    </>
  );
}
