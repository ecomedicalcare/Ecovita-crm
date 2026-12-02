import { useEffect, useMemo, useState } from 'react';
import type { CitaAgenda } from '@ecovita/shared';
import { useVista } from '@/lib/consulta';
import { ESTADOS_LISTA, FILTRO_LISTA_VACIO, filtrarLista, type FiltroLista } from './listaFiltro';
import { ListaFiltros } from './ListaFiltros';
import { imprimirLista } from './imprimirLista';
import { ESTADO, LISTA, SALA } from './clasesLista';
import { Origen } from '../Origen';
import { Boton, BotonIcono, Icono, Paginacion, Vacio, hace } from '@/kit';
import { colorDe, diaLargo, dinero, estudiosTxt, h12, nombreEstado, porDia, vis } from '../util';
import '@/kit/estilos/modulos/agenda.css';

/** Lista: las citas del rango agrupadas por día, con su barra de filtros (estados, pago, método, origen, estudio, médico),
 *  «Limpiar», «Imprimir lista» y los totales de lo filtrado en el encabezado (alFiltrar). */
const POR_PAGINA = 100;

export function Lista({ citas: todas, hoy, abrir, desde, hasta, rango, alFiltrar, centro }: {
  citas: CitaAgenda[]; hoy: string; abrir: (c: CitaAgenda) => void; desde: string; hasta: string; rango: (d: string, h: string) => void;
  alFiltrar: (c: CitaAgenda[]) => void; centro: string;
}) {
  const [f, setF] = useVista<FiltroLista>('agenda:lista-filtro', FILTRO_LISTA_VACIO);
  const citas = useMemo(() => filtrarLista(todas, f), [todas, f]);
  useEffect(() => { alFiltrar(citas); }, [citas]); // eslint-disable-line react-hooks/exhaustive-deps
  // ag-6: con muchas citas (2,000 en un mes) se pinta de 100 en 100 con la paginación del kit; imprimir y los totales usan todas
  const [pag, setPag] = useState(1);
  useEffect(() => setPag(1), [citas]);
  const paginas = Math.max(1, Math.ceil(citas.length / POR_PAGINA)), p = Math.min(pag, paginas);
  const porDiaTotal = useMemo(() => new Map([...porDia(citas)].map(([d, ls]) => [d, ls.length])), [citas]);
  const por = [...porDia(citas.slice((p - 1) * POR_PAGINA, p * POR_PAGINA))];
  const fichas = [...f.estados.map((x) => ESTADOS_LISTA.find(([k]) => k === x)?.[1] ?? x), f.pago, f.metodo, f.origen, f.estudio].filter(Boolean) as string[];
  return (
    <div className={LISTA.raiz}>
      <ListaFiltros citas={todas} f={f} poner={(c) => setF((a) => ({ ...a, ...c }))} hoy={hoy} desde={desde} hasta={hasta} rango={rango} n={citas.length}
        imprimir={() => imprimirLista(citas, `${diaLargo(desde)} — ${diaLargo(hasta)}`, fichas, centro)} />
      {!por.length ? <Vacio icono="search" titulo={todas.length ? 'Ninguna cita cumple los filtros' : 'No hay citas en estas fechas'} detalle={todas.length ? 'Quita algún filtro o pulsa «Limpiar».' : 'Cambia el rango o los filtros.'} /> : por.map(([d, ls]) => (
        <section key={d} className={LISTA.dia(d === hoy)}>
          <h4>{diaLargo(d)} <small>{porDiaTotal.get(d) ?? ls.length} cita{(porDiaTotal.get(d) ?? ls.length) === 1 ? '' : 's'}{d === hoy ? ' · hoy' : ` · ${hace(d)}`}</small></h4>
          <ul className={LISTA.filas}>
            {ls.map((c, i) => (
              <li key={c.id} style={{ ['--k' as string]: colorDe(c), ['--i' as string]: Math.min(i, 12) }}>
                <button type="button" className={LISTA.fila} data-vis={vis(c)} onClick={() => abrir(c)}>
                  <span className={LISTA.hora}>{c.hora ? h12(c.hora) : 'Sin hora'}</span>
                  <span className={LISTA.texto}><b>{c.nombre} <Origen c={c} /></b><small>{estudiosTxt(c)}{c.medico_nombre ? ` · ${c.medico_nombre}` : ''}</small></span>
                  <span className={LISTA.monto}>{dinero(c.costo_final)}{c.pagado && <small><Icono n="badge-check" /> Cobrada</small>}
                    {c.metodo_pago_nombre && <small className={LISTA.pago}><Icono n="wallet" /> {[c.metodo_pago_nombre, c.cuenta_destino_nombre].filter(Boolean).join(' · ')}</small>}</span>
                  <span className={ESTADO}>{nombreEstado(c)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {paginas > 1 && <Paginacion pagina={p} paginas={paginas} total={citas.length} desde={(p - 1) * POR_PAGINA + 1} hasta={Math.min(p * POR_PAGINA, citas.length)}
        onIr={(n) => { setPag(n); document.querySelector('.ag-lista')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }} />}
    </div>
  );
}

/** Sala de espera de hoy: por llegar → en sala → en atención → atendidas, con su acción y el tiempo de espera. */
export function Sala({ citas, abrir, accion, puede, imprimir }: {
  citas: CitaAgenda[]; abrir: (c: CitaAgenda) => void; accion: (c: CitaAgenda, paso: 'llegada' | 'atencion' | 'llamar') => void; puede: boolean;
  /** Impresora de «Atendidas»: el cierre de caja de hoy. */
  imprimir?: () => void;
}) {
  const activas = citas.filter((c) => ['pendiente', 'confirmada'].includes(c.estado));
  const cols: [string, string, string, CitaAgenda[]][] = [
    ['por', 'Por llegar', 'clock', activas.filter((c) => !c.hora_llegada)],
    ['sala', 'En sala', 'armchair', activas.filter((c) => c.hora_llegada && !c.hora_inicio_atencion).sort((a, b) => String(a.hora_llegada).localeCompare(String(b.hora_llegada)))],
    ['aten', 'En atención', 'stethoscope', activas.filter((c) => c.hora_inicio_atencion)],
    ['fin', 'Atendidas', 'flag', citas.filter((c) => c.estado === 'completada')],
  ];
  return (
    <div className={SALA.raiz}>
      {cols.map(([k, t, ico, ls]) => (
        <section key={k} className={SALA.col}>
          <h4 className={SALA.titulo}><Icono n={ico} /> {t} <span className={SALA.cuenta}>{ls.length}</span>
            {k === 'fin' && imprimir && <BotonIcono className={SALA.imprimir} icono="printer" etiqueta="Imprimir el cierre de caja de hoy" onClick={imprimir} />}</h4>
          {!ls.length && <p className={SALA.vacio}>Nadie aquí.</p>}
          {ls.map((c, i) => (
            <article key={c.id} className={SALA.tarjeta} style={{ ['--k' as string]: colorDe(c), ['--i' as string]: i }}>
              <button type="button" className={SALA.boton} onClick={() => abrir(c)}>
                {c.turno && <span className={SALA.turno}>{c.turno}</span>}
                <b>{c.nombre} <Origen c={c} corto /></b>
                <small>{c.hora ? h12(c.hora) : 'Sin hora'} · {estudiosTxt(c)}</small>
                {k === 'sala' && c.hora_llegada && <small className={SALA.espera}><Icono n="hourglass" /> Esperando {hace(c.hora_llegada).replace('hace ', '')}</small>}
                {k === 'aten' && c.hora_inicio_atencion && <small className={SALA.espera}><Icono n="timer" /> Desde {hace(c.hora_inicio_atencion)}</small>}
              </button>
              {puede && k === 'por' && <Boton variante="soft" tamano="sm" icono="log-in" onClick={() => accion(c, 'llegada')}>Llegó</Boton>}
              {puede && k === 'sala' && <Boton variante="primary" tamano="sm" icono="megaphone" onClick={() => accion(c, 'atencion')}>Pasar a atención</Boton>}
              {puede && k === 'aten' && <Boton variante="ghost" tamano="sm" icono="bell-ring" onClick={() => accion(c, 'llamar')}>Volver a llamar{c.llamados > 1 ? ` (${c.llamados})` : ''}</Boton>}
            </article>
          ))}
        </section>
      ))}
    </div>
  );
}
