import { useState } from 'react';
import { CON_ARCHIVO, CON_PAGO, NOMBRE_DECL, SIN_ARCHIVO, type EstadoDecl, type FilaDeclaracion } from '@ecovita/shared';
import { Apilado, BotonIcono, Campo, CampoControl, Celda, CeldaAcciones, Icono, Lista, money, Tabla, toast, Vacio, BarraHerramientas, CeldaTitulo, Fila } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { bajarDecl, claveDeclaraciones, declaraciones } from '../api';
import { APOYO } from '../clases';
import { bajarIr13 } from './ir13';
import { bajarIr17 } from './ir17';
import { ModalPagarDecl } from './ModalPagarDecl';
import { ModalPresentar } from './ModalPresentar';
import { NovedadesTss } from './NovedadesTss';
import { Aviso } from '@/components/ecognia/Bloques';
import type { Tono } from '@/components/ecognia/tonos';
import { Insignia } from '@/components/ecognia/Insignias';

/**
 * Pestaña Declaraciones (nom-7d, aprobada por Carlos el 15-dic-2026): las del mes elegido (por defecto el anterior, que
 * es el que se declara ahora) y las anuales, con su vencimiento, su estado y las acciones de cada una: bajar el archivo
 * (o el IR-13 en Excel y PDF), marcarla presentada con su número y pagarla (TSS e IR-3) con su asiento.
 */
const COLS = 'minmax(14rem, 1.8fr) minmax(8rem, .9fr) minmax(6rem, .6fr) minmax(8rem, .9fr) minmax(8rem, .9fr) 8.5rem';
const ESTADO: Record<EstadoDecl, [string, Tono]> = {
  pendiente: ['Pendiente', 'aviso'], exportada: ['Archivo bajado', 'info'],
  presentada: ['Presentada', 'info'], pagada: ['Pagada', 'ok'],
};
export const dma = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}`;
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const nombrePeriodo = (f: FilaDeclaracion) =>
  f.tipo === 'ir13' || f.tipo === 'dgt3' ? `Año ${f.periodo.slice(0, 4)}` : `${MESES[Number(f.periodo.slice(5, 7)) - 1]} ${f.periodo.slice(0, 4)}`;

export function Declaraciones() {
  const [mes, setMes] = useState('');
  const { datos: d, error } = useConsulta(claveDeclaraciones(mes), () => declaraciones(mes));
  const [presentar, setPresentar] = useState<FilaDeclaracion | null>(null);
  const [pagar, setPagar] = useState<FilaDeclaracion | null>(null);
  if (error && !d) return <Vacio error icono="circle-x" titulo="No se pudieron cargar las declaraciones" detalle={String(error)} />;
  if (!d) return <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>;
  const bajar = (f: FilaDeclaracion) => {
    const pedir = f.tipo === 'ir13' ? bajarIr13(f.periodo) : f.tipo === 'ir17' ? bajarIr17(f.periodo) : bajarDecl(f.tipo, f.periodo);
    void pedir.catch((x: Error) => toast('error', x.message));
  };
  const hoy = new Date().toISOString().slice(0, 10);
  return (
    <Apilado>
      <Lista>
        <BarraHerramientas clase="items-end">
          <h2 className="m-0 min-w-0 flex-1 text-base font-bold max-sm:basis-full">Declaraciones</h2>
          <CampoControl etiqueta="Mes que se declara">
            <Campo type="month" value={d.mes.slice(0, 7)} max={hoy.slice(0, 7)} onChange={(x) => setMes(x.target.value)} />
          </CampoControl>
        </BarraHerramientas>
        <Apilado clase="p-4">
          {d.proxima ? (
            <Aviso tono={d.proxima.dias < 0 ? 'peligro' : d.proxima.dias <= 5 ? 'aviso' : 'info'} icono="calendar-clock">
              Próximo vencimiento: {NOMBRE_DECL[d.proxima.tipo]}, el {dma(d.proxima.vence)}
              {d.proxima.dias < 0 ? ` (venció hace ${-d.proxima.dias} día${d.proxima.dias === -1 ? '' : 's'})` : d.proxima.dias === 0 ? ' (hoy)' : ` (en ${d.proxima.dias} día${d.proxima.dias === 1 ? '' : 's'})`}
            </Aviso>
          ) : <p className={APOYO}>{d.filas.some((f) => f.estado === 'pendiente' && !f.motivo) ? 'No hay vencimientos próximos en este período.'
            : d.filas.every((f) => f.motivo || f.estado === 'pagada' || (f.estado === 'presentada' && !CON_PAGO.includes(f.tipo)))
              ? (d.filas.some((f) => !f.motivo) ? 'Todo lo de este período está presentado y pagado.' : 'Nada que declarar este mes: cada declaración dice por qué.')
              : 'No hay vencimientos próximos en este período.'}</p>}
          <p className={APOYO}>Los formatos de la TSS y del SIRLA son de fábrica y están por confirmar: ajústalos en Configuraciones › Nómina y personal › Banco y declaraciones con el instructivo vigente. El IR-3 no lleva archivo: la DGII toma el detalle del archivo de la TSS. El IR-17 suma las retenciones de ISR de todas las compras pagadas en el mes, honorarios incluidos.</p>
        </Apilado>
        <Tabla etiqueta="Declaraciones del período" cols={COLS} cabeceras={['Declaración', 'Vence', { texto: 'Cantidad', num: true },
          { texto: 'Monto', num: true }, 'Estado']}>
          {d.filas.map((f) => {
            const [txt, tono] = ESTADO[f.estado];
            const puedeBajar = d.permisos.declarar && CON_ARCHIVO.concat('ir13', 'ir17').includes(f.tipo) && !f.motivo;
            const puedePresentar = d.permisos.declarar && !f.motivo && (f.estado === 'exportada' || (SIN_ARCHIVO.includes(f.tipo) && f.estado === 'pendiente'));
            const puedePagar = d.permisos.pagar && CON_PAGO.includes(f.tipo) && f.estado === 'presentada' && f.monto > 0 && !f.propia;
            return (
              <Fila key={`${f.tipo}-${f.periodo}`}>
                <CeldaTitulo><b>{NOMBRE_DECL[f.tipo]}</b>
                  <small>{nombrePeriodo(f)}{f.confirmacion && ` · N.º ${f.confirmacion}`}{f.pagadoEn && ` · pagada el ${dma(f.pagadoEn)}`}</small>
                  {f.motivo && <small>{f.motivo}</small>}</CeldaTitulo>
                <Celda etiqueta="Vence"><span className="tabular-nums">{dma(f.vence)}</span></Celda>
                <Celda etiqueta="Cantidad" num><span className="tabular-nums">{f.empleados}</span></Celda>
                <Celda etiqueta="Monto" num><span>{CON_PAGO.includes(f.tipo) ? money(f.monto) : '—'}</span></Celda>
                <Celda etiqueta="Estado"><Insignia tono={tono}>{txt}</Insignia></Celda>
                <CeldaAcciones>
                  {puedeBajar && <BotonIcono icono={f.tipo === 'ir13' || f.tipo === 'ir17' ? 'file-spreadsheet' : 'file-down'}
                    etiqueta={f.tipo === 'ir13' || f.tipo === 'ir17' ? `Bajar el ${f.tipo === 'ir13' ? 'IR-13' : 'IR-17'} en Excel y PDF` : `Bajar el archivo de ${NOMBRE_DECL[f.tipo]}`} onClick={() => bajar(f)} />}
                  {puedePresentar && <BotonIcono icono="stamp" etiqueta={`Marcar presentada ${NOMBRE_DECL[f.tipo]}`} onClick={() => setPresentar(f)} />}
                  {puedePagar && <BotonIcono icono="hand-coins" etiqueta={`Pagar ${NOMBRE_DECL[f.tipo]}`} onClick={() => setPagar(f)} />}
                </CeldaAcciones>
              </Fila>);
          })}
        </Tabla>
      </Lista>
      <NovedadesTss mes={d.mes} novedades={d.novedades} editar={d.permisos.declarar && d.filas.find((f) => f.tipo === 'tss_nv')?.estado !== 'presentada'} />
      <ModalPresentar fila={presentar} onCerrar={() => setPresentar(null)} />
      <ModalPagarDecl fila={pagar} onCerrar={() => setPagar(null)} />
    </Apilado>
  );
}
