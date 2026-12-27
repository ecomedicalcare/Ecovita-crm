import { useParams, useSearchParams } from 'react-router-dom';
import type { Conciliacion, DetalleConciliacion } from '@ecovita/shared';
import { BotonEnlace, CabeceraPagina, Cargando, Celda, CeldaAcciones, CeldaTitulo, Fila, Lista, Pagina, Tabla } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { SUB } from './clases';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { TrabajoConc } from './TrabajoConc';
import '@/estilos/modulos-propios.css';

/**
 * Conciliación bancaria (fin-7d1): /tesoreria/conciliacion/:id es la pantalla de trabajo de una; /tesoreria/conciliacion
 * ?banco=N es el historial de las de un banco (cerradas y la abierta).
 */
const fd = (f: string) => new Date(`${f}T12:00`).toLocaleDateString('es-DO', { day: '2-digit', month: 'short', year: 'numeric' });

const COLS = 'minmax(11rem, 1fr) 10rem 8rem 10rem 7rem';

export default function PaginaConciliacion() {
  const id = Number(useParams().id) || 0, banco = Number(useSearchParams()[0].get('banco')) || 0;
  const ck = useConsulta<DetalleConciliacion | { items: Conciliacion[] }>(id ? `/api/tesoreria/conciliacion?id=${id}` : `/api/tesoreria/conciliaciones?banco=${banco}`, (): Promise<DetalleConciliacion | { items: Conciliacion[] }> => (id ? api.conciliacion(id) : api.conciliaciones(banco)), { mantener: true }), k = ck.datos;
  const titulo = id && k && 'conciliacion' in k ? k.conciliacion : null, lista = !id && k && 'items' in k ? k.items : null;
  return (
    <Pagina>
      <CabeceraPagina icono="scale" titulo="Conciliación bancaria"
        sub={titulo ? <>{titulo.banco} · al {fd(titulo.hasta)} · <Insignia tono={titulo.estado === 'cerrada' ? 'ok' : 'aviso'}>{titulo.estado === 'cerrada' ? `Cerrada ${titulo.cerrada ?? ''}` : 'Abierta'}</Insignia>{titulo.archivo ? ` · ${titulo.archivo}` : ''}</>
          : lista?.[0]?.banco ?? 'Historial del banco'}
        acciones={<BotonEnlace href="/tesoreria?tab=conciliacion" icono="arrow-left">Conciliación</BotonEnlace>} />
      {id ? <TrabajoConc id={id} /> : <Lista etiqueta="Conciliaciones">
        {!lista ? (ck.error ? <Vacio caso="error" titulo="No se pudieron cargar las conciliaciones" detalle={ck.error} onReintentar={() => void ck.recargar()} /> : <Cargando clase="p-4" />) : !lista.length ? <Vacio icono="scale" titulo="Este banco no tiene conciliaciones" detalle="Importa su extracto desde Tesorería › Conciliación." />
          : <Tabla etiqueta="Conciliaciones" cols={COLS} cabeceras={['Corte', { texto: 'Saldo del banco', num: true }, 'Líneas', 'Estado']}>
            {lista.map((c) => <Fila key={c.id}>
              <CeldaTitulo><b>{fd(c.hasta)}</b><small className={SUB}>{c.desde ? `desde ${fd(c.desde)}` : ''}{c.archivo ? ` · ${c.archivo}` : ''}</small></CeldaTitulo>
              <Celda etiqueta="Saldo" num><b>{api.dinero(c.saldo_extracto)}</b></Celda>
              <Celda etiqueta="Líneas"><b>{c.lineas_n}</b>{c.pendientes > 0 && <small className={SUB}>{c.pendientes} pendientes</small>}</Celda>
              <Celda etiqueta="Estado"><Insignia tono={c.estado === 'cerrada' ? 'ok' : 'aviso'}>{c.estado === 'cerrada' ? `Cerrada ${c.cerrada ?? ''}` : 'Abierta'}</Insignia></Celda>
              <CeldaAcciones><BotonEnlace href={`/tesoreria/conciliacion/${c.id}`} tamano="sm" icono="eye">Abrir</BotonEnlace></CeldaAcciones>
            </Fila>)}
          </Tabla>}
      </Lista>}
    </Pagina>
  );
}
