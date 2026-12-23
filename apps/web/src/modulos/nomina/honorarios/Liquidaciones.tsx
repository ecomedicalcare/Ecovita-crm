import { useState } from 'react';
import { NOMBRE_ESTADO_LIQ, anioConstancias, esMesConstancias, mesAnterior, nombreMesLiq, type DatosHonorarios, type EstadoLiquidacion } from '@ecovita/shared';
import { Apilado, Boton, BotonIcono, Celda, CeldaAcciones, money, Tabla, toast, Vacio } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { Campo } from '../ficha/FormDatos';
import { APOYO, CAMPOS, TITULO } from '../clases';
import { Bloque } from '../ponche/Horarios';
import { Aviso } from '@/components/ecognia/Bloques';
import { DetalleLiq } from './DetalleLiq';
import { ModalConstancias } from './ModalConstancias';
import { calcularLiquidaciones, claveLiquidaciones, liquidaciones } from './api';
import { Insignia } from '@/components/ecognia/Insignias';

/**
 * Honorarios › Liquidaciones (hon-3a, L1–L7): una por médico y mes. «Calcular el mes» crea o rehace las que no están
 * aprobadas; antes de que termine el mes quedan en borrador. El detalle se abre debajo de la lista. hon-4a2: las
 * constancias anuales de retención, con aviso en enero.
 */
export const TONO_LIQ: Record<EstadoLiquidacion, string> = {
  borrador: 'ck-tag--info', calculada: 'ck-tag--warn', aprobada: 'ck-tag--ok', pagada: 'ck-tag--viol', anulada: 'ck-tag--danger',
};
const COLS = 'minmax(12rem, 1.8fr) minmax(8rem, 1fr) minmax(8rem, 1fr) minmax(8rem, 1fr) 6rem';

export function Liquidaciones({ d }: { d: DatosHonorarios }) {
  const [mes, setMes] = useState(() => mesAnterior(d.hoy));
  const [ver, setVer] = useState(0);
  const [ocupado, setOcupado] = useState(false);
  const [constancias, setConstancias] = useState(false);
  const clave = claveLiquidaciones(mes);
  const { datos: r, error } = useConsulta(clave, () => liquidaciones(clave), { activa: /^\d{4}-\d{2}$/.test(mes) });
  const vivas = r?.filas.filter((f) => f.estado !== 'anulada') ?? [];
  const neto = vivas.reduce((t, f) => t + f.neto, 0);
  const calcular = async () => {
    setOcupado(true);
    try { toast('ok', (await calcularLiquidaciones(mes)).mensaje); } catch (e) { toast('error', (e as Error).message); } finally { setOcupado(false); }
  };
  return (
    <Apilado>
      <section className="ck-card flex min-w-0 flex-col gap-6 p-6 max-sm:p-4" aria-labelledby="liq-titulo">
        <div className="flex flex-col gap-2"><h2 id="liq-titulo" className={TITULO}>Mes</h2>
          <p className={APOYO}>Cada médico tiene una liquidación por mes. Lo que llega tarde a un mes ya liquidado entra como ajuste en la siguiente. La aprueba
            otra persona; al aprobarla se crea la compra del médico y se paga desde aquí.</p></div>
        {esMesConstancias(d.hoy) && <Aviso tono="aviso" titulo={`Toca emitir las constancias de ${anioConstancias(d.hoy)}`}>Cada médico necesita la de lo que se le retuvo el año pasado para su declaración jurada.</Aviso>}
        <div className={CAMPOS}>
          <Campo etiqueta="Mes"><input type="month" className="ck-input" value={mes} max={d.hoy.slice(0, 7)} onChange={(e) => { setMes(e.target.value); setVer(0); }} /></Campo>
        </div>
        <div className="flex flex-wrap gap-2"><Boton icono="file-badge" onClick={() => setConstancias(true)}>Constancias de retención</Boton></div>
      </section>
      <ModalConstancias abierto={constancias} anioInicial={anioConstancias(d.hoy)} onCerrar={() => setConstancias(false)} />
      {error && !r ? <Vacio error icono="triangle-alert" titulo="No se pudieron cargar las liquidaciones" detalle={String(error)} />
        : !r ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
        : <>
          <Bloque titulo={`${nombreMesLiq(mes)} · ${money(neto)} neto`} icono="file-check"
            accion={r.gestiona && <Boton variante={ver > 0 ? undefined : 'primary'} tamano="sm" icono="calculator" ocupado={ocupado} onClick={() => void calcular()}>Calcular el mes</Boton>}>
            {r.filas.length ? <Tabla etiqueta={`Liquidaciones de ${nombreMesLiq(mes)}`} cols={COLS}
              cabeceras={['Médico', { texto: 'Bruto', num: true }, { texto: 'Retención', num: true }, { texto: 'Neto', num: true }]}>
              {r.filas.map((f) => <div key={f.id} role="row" className="ck-fila">
                <div className="ck-fila__main ck-fila__t" role="cell"><b>{f.medico}</b><span className="mt-2 flex flex-wrap gap-2">
                  <small className="text-muted-foreground">{f.numero}{f.ncf ? ` · ${f.ncf}` : ''}</small><span className={`ck-tag ${TONO_LIQ[f.estado]}`}>{NOMBRE_ESTADO_LIQ[f.estado]}</span>
                  {f.objeciones > 0 && <Insignia tono="aviso">{f.objeciones} {f.objeciones === 1 ? 'objeción' : 'objeciones'}</Insignia>}
                  {f.conforme && <Insignia tono="ok">Conforme</Insignia>}</span></div>
                <Celda etiqueta="Bruto" num><span className="tabular-nums">{money(f.bruto)}</span></Celda>
                <Celda etiqueta="Retención" num><span className="tabular-nums">{f.retencion ? `−${money(f.retencion)}` : '—'}</span></Celda>
                <Celda etiqueta="Neto" num><b className="tabular-nums">{money(f.neto)}</b></Celda>
                <CeldaAcciones><BotonIcono icono={ver === f.id ? 'chevron-up' : 'list'} etiqueta={`${ver === f.id ? 'Ocultar' : 'Ver'} la liquidación de ${f.medico}`}
                  onClick={() => setVer(ver === f.id ? 0 : f.id)} /></CeldaAcciones>
              </div>)}
            </Tabla> : <Vacio icono="calendar-search" titulo={`Sin liquidaciones en ${nombreMesLiq(mes)}`}
              detalle={r.gestiona ? 'Toque «Calcular el mes» para crearlas con la producción del mes.' : 'Todavía no se ha calculado este mes.'} />}
          </Bloque>
          {ver > 0 && r.filas.some((f) => f.id === ver) && <DetalleLiq id={ver} />}
        </>}
    </Apilado>
  );
}
