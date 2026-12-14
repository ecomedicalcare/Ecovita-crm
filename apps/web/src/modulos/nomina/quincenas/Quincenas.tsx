import { NOMBRE_ESTADO_PERIODO, nombreQuincena, type EstadoPeriodo } from '@ecovita/shared';
import { Boton, BotonIcono, Celda, Tabla, Vacio, money, nf } from '@/kit';
import { useConsulta, useVista } from '@/lib/consulta';
import { CLAVE_QUINCENAS, calcularQuincena, quincenas } from '../api';
import { hacer } from '../novedades/comun';
import { DetalleQuincena } from './DetalleQuincena';

/**
 * Pestaña Quincenas (nom-3, aprobada por Carlos el 13-dic-2026): la lista de quincenas con sus totales y la que toca
 * calcular. Quien prepara la nómina calcula; otra persona aprueba. Al abrir una se ve su detalle con los recibos.
 */
const COLS = 'minmax(13rem, 1.6fr) minmax(7rem, .7fr) minmax(6rem, .6fr) minmax(8rem, .9fr) minmax(8rem, .9fr) minmax(8rem, .9fr) minmax(8rem, .9fr) 5.5rem';
const TONO: Record<EstadoPeriodo, string> = { calculada: 'ck-tag--warn', aprobada: 'ck-tag--ok', pagada: 'ck-tag--info' };
export const EstadoPeriodoTag = ({ e }: { e: EstadoPeriodo }) => <span className={`ck-tag ${TONO[e]}`}>{NOMBRE_ESTADO_PERIODO[e]}</span>;

export function Quincenas({ editar, aprobar }: { editar: boolean; aprobar: boolean }) {
  const [v, setV] = useVista('nomina-quincenas', { abierta: 0 });
  const { datos: l, error } = useConsulta(CLAVE_QUINCENAS, quincenas);
  const abrir = (abierta: number) => setV({ abierta });
  if (v.abierta) return <DetalleQuincena id={v.abierta} editar={editar} aprobar={aprobar} volver={() => abrir(0)} />;
  const abiertaYa = l?.filas.find((f) => f.quincena === l.siguiente);
  const accion = editar && l ? (
    <Boton variante="primary" icono="calculator" className="max-sm:w-full" onClick={() => void hacer(async () => { const r = await calcularQuincena(l.siguiente); if (r.id) abrir(r.id); return r; })}>
      {abiertaYa ? 'Recalcular' : 'Calcular'}
    </Boton>) : null;
  return (
    <section className="ck-card ck-lista">
      <div className="ck-lista__tools items-center">
        <p className="m-0 min-w-0 flex-1 text-sm text-muted-foreground">{l && <><b className="text-foreground">Sigue: {nombreQuincena(l.siguiente)}.</b> </>}
          Cada quincena se calcula, la aprueba otra persona y queda congelada. Para corregirla antes del pago, se reabre con una nota.</p>
        {accion}
      </div>
      {error && !l ? <Vacio error icono="wifi-off" titulo="No se pudieron cargar las quincenas" detalle={String(error)} />
        : !l ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
        : !l.filas.length ? <Vacio icono="calculator" titulo="Aún no hay quincenas calculadas"
            detalle="El cálculo toma a cada empleado activo con su salario, las novedades aprobadas y las cuotas de sus préstamos." />
        : <Tabla etiqueta="Quincenas" cols={COLS} cabeceras={['Quincena', 'Estado', { texto: 'Empleados', num: true }, { texto: 'Bruto', num: true },
            { texto: 'Descuentos', num: true }, { texto: 'Neto', num: true }, { texto: 'Costo clínica', num: true }]}>
          {l.filas.map((p) => (
            <div key={p.id} role="row" className="ck-fila">
              <div className="ck-fila__main ck-fila__t" role="cell"><button type="button" className="ck-link text-left font-semibold" onClick={() => abrir(p.id)}>{p.nombre}</button>
                <small>{p.aprobadoPor ? `Aprobó ${p.aprobadoPor}` : p.calculadoPor ? `Calculó ${p.calculadoPor}` : ''}{p.bloqueos ? ` · ${nf(p.bloqueos)} aviso(s) por resolver` : ''}</small></div>
              <Celda etiqueta="Estado"><EstadoPeriodoTag e={p.estado} /></Celda>
              <Celda etiqueta="Empleados" num><span>{nf(p.empleados)}</span></Celda>
              <Celda etiqueta="Bruto" num><span>{money(p.bruto)}</span></Celda>
              <Celda etiqueta="Descuentos" num><span>{money(p.descuentos)}</span></Celda>
              <Celda etiqueta="Neto" num><b>{money(p.neto)}</b></Celda>
              <Celda etiqueta="Costo clínica" num><span>{money(p.costo)}</span></Celda>
              <div className="ck-fila__acts" role="cell"><BotonIcono icono="panel-right" etiqueta={`Abrir la ${p.nombre}`} onClick={() => abrir(p.id)} /></div>
            </div>))}
        </Tabla>}
    </section>
  );
}
