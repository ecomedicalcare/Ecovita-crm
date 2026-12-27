import { useState } from 'react';
import { NOMBRE_ESTADO_LIQ, nombreMesLiq } from '@ecovita/shared';
import { BotonIcono, Celda, Tabla, Vacio, money, Reintentar } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { Bloque } from '../nomina/ponche/Horarios';
import { TONO_LIQ } from '../nomina/honorarios/Liquidaciones';
import { CLAVE_LIQUIDACIONES, liquidaciones } from './api';
import { DetalleMiLiq } from './DetalleMiLiq';

/** Sus liquidaciones, de la más reciente a la más vieja (hon-4b, P7). El detalle se abre debajo, como en Nómina. */
const COLS = 'minmax(12rem, 1.8fr) minmax(8rem, 1fr) minmax(8rem, 1fr) minmax(8rem, 1fr) 6rem';

export function MisLiquidaciones() {
  const { datos: r, error, recargar } = useConsulta(CLAVE_LIQUIDACIONES, liquidaciones);
  const [ver, setVer] = useState(0);
  if (error && !r) return <Vacio error icono="triangle-alert" titulo="No se pudieron cargar sus liquidaciones" detalle={String(error)} extra={<Reintentar fn={recargar} />} />;
  if (!r) return <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>;
  return (
    <div className="ck-apilado">
      <Bloque titulo={`Liquidaciones · ${r.filas.length}`} icono="file-check">
        {r.filas.length ? <Tabla etiqueta="Mis liquidaciones" cols={COLS}
          cabeceras={['Mes', { texto: 'Bruto', num: true }, { texto: 'Retención', num: true }, { texto: 'Neto', num: true }]}>
          {r.filas.map((f) => <div key={f.id} role="row" className="ck-fila">
            <div className="ck-fila__main ck-fila__t" role="cell"><b>{nombreMesLiq(f.mes)}</b><span className="mt-2 flex flex-wrap gap-2">
              <small className="text-muted-foreground">{f.numero}</small><span className={`ck-tag ${TONO_LIQ[f.estado]}`}>{NOMBRE_ESTADO_LIQ[f.estado]}</span>
              {f.mias_pendientes > 0 && <span className="ck-tag ck-tag--warn">{f.mias_pendientes === 1 ? '1 objeción suya' : `${f.mias_pendientes} objeciones suyas`}</span>}
              {f.conforme_en && <span className="ck-tag ck-tag--ok">Conforme</span>}</span></div>
            <Celda etiqueta="Bruto" num><span className="tabular-nums">{money(f.bruto)}</span></Celda>
            <Celda etiqueta="Retención" num><span className="tabular-nums">{f.retencion ? `−${money(f.retencion)}` : '—'}</span></Celda>
            <Celda etiqueta="Neto" num><b className="tabular-nums">{money(f.neto)}</b></Celda>
            <div className="ck-fila__acts" role="cell"><BotonIcono icono={ver === f.id ? 'chevron-up' : 'list'}
              etiqueta={`${ver === f.id ? 'Ocultar' : 'Ver'} la liquidación de ${nombreMesLiq(f.mes)}`} onClick={() => setVer(ver === f.id ? 0 : f.id)} /></div>
          </div>)}
        </Tabla> : <Vacio icono="file-search" titulo="Todavía no tiene liquidaciones" detalle="Cada mes la administración calcula su liquidación; aquí la verá para revisarla antes de que se apruebe." />}
      </Bloque>
      {ver > 0 && r.filas.some((f) => f.id === ver) && <DetalleMiLiq id={ver} />}
    </div>
  );
}
