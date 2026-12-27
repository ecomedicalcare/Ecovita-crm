import { BotonIcono, Celda, Tabla, Vacio, money, toast, Reintentar } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { APOYO } from '../nomina/clases';
import { Bloque } from '../nomina/ponche/Horarios';
import { CLAVE_CONSTANCIAS, constancias } from './api';
import { imprimirMiConstancia } from './imprimir';

/** Sus constancias anuales de retención (hon-4b, P6 y P7): una por año con liquidaciones pagadas, para su declaración jurada. */
const COLS = 'minmax(8rem, 1fr) minmax(8rem, 1fr) minmax(8rem, 1fr) 6rem';

export function MisConstancias() {
  const { datos: r, error, recargar } = useConsulta(CLAVE_CONSTANCIAS, constancias);
  if (error && !r) return <Vacio error icono="triangle-alert" titulo="No se pudieron cargar sus constancias" detalle={String(error)} extra={<Reintentar fn={recargar} />} />;
  if (!r) return <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>;
  return (
    <Bloque titulo="Constancias de retención" icono="file-badge">
      <p className={`${APOYO} p-4`}>Cada liquidación cuenta en el año de su primer pago. Imprímala o guárdela en PDF para su declaración jurada.</p>
      {r.anios.length ? <Tabla etiqueta="Mis constancias" cols={COLS} cabeceras={['Año', 'Liquidaciones', { texto: 'ISR retenido', num: true }]}>
        {r.anios.map((a) => <div key={a.anio} role="row" className="ck-fila">
          <div className="ck-fila__main ck-fila__t" role="cell"><b className="tabular-nums">{a.anio}</b></div>
          <Celda etiqueta="Liquidaciones"><span className="tabular-nums">{a.liquidaciones}</span></Celda>
          <Celda etiqueta="ISR retenido" num><span className="tabular-nums">{a.retencion ? money(a.retencion) : '—'}</span></Celda>
          <div className="ck-fila__acts" role="cell"><BotonIcono icono="printer" etiqueta={`Imprimir la constancia de ${a.anio}`}
            onClick={() => void imprimirMiConstancia(a.anio).catch((e: Error) => toast('error', e.message))} /></div>
        </div>)}
      </Tabla> : <Vacio icono="file-search" titulo="Todavía no tiene liquidaciones pagadas" detalle="La constancia de cada año sale cuando se le paga la primera liquidación." />}
    </Bloque>
  );
}
