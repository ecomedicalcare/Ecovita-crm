import { useState } from 'react';
import { TIPOS_PRESTAMO, nombreDe, nombreQuincena } from '@ecovita/shared';
import { Boton, BotonIcono, Celda, Filtro, Paginacion, Tabla, Vacio, money, nf } from '@/kit';
import { useConsulta, useVista } from '@/lib/consulta';
import { clavePrestamos, prestamos, type FiltrosPrestamos } from '../api';
import { EstadoPre } from '../novedades/comun';
import { ModalPrestamo } from './ModalPrestamo';
import { PanelPrestamo, type Permisos } from './PanelPrestamo';

/**
 * Pestaña Préstamos (nom-2, §3.3): préstamos y avances con su saldo y la próxima cuota. Flujo: se registra → otra persona
 * lo aprueba → quien paga la nómina lo desembolsa por Tesorería → la nómina cobra las cuotas → saldado. El detalle (tabla
 * de cuotas, movimientos y acciones) se abre en el panel lateral.
 */
const INICIAL: FiltrosPrestamos = { estado: 'vigentes', tipo: '', empleado: '', p: 1 };
const COLS = 'minmax(13rem, 1.6fr) minmax(7rem, .7fr) minmax(8rem, .8fr) minmax(8rem, .8fr) minmax(10rem, 1.1fr) minmax(8rem, .8fr) 5.5rem';

export function Prestamos({ permisos }: { permisos: Permisos }) {
  const [f, setF] = useVista('nomina-prestamos', INICIAL);
  const poner = (x: Partial<FiltrosPrestamos>) => setF((a) => ({ ...a, p: 1, ...x }));
  const { datos: l, error } = useConsulta(clavePrestamos(f), () => prestamos(f), { mantener: true });
  const [nuevo, setNuevo] = useState(false);
  const [abierto, setAbierto] = useState<number | null>(null);
  return (
    <section className="ck-card ck-lista">
      <div className="ck-lista__tools items-end" role="search">
        <Filtro etiqueta="Estado"><select className="ck-select min-w-0 max-xs:w-full" value={f.estado} onChange={(x) => poner({ estado: x.target.value })}>
          <option value="vigentes">Vigentes</option><option value="registrado">Por aprobar</option><option value="aprobado">Por desembolsar</option>
          <option value="activo">Activos</option><option value="saldado">Saldados</option><option value="anulado">Anulados</option>
          <option value="rechazado">Rechazados</option><option value="">Todos</option></select></Filtro>
        <Filtro etiqueta="Tipo"><select className="ck-select min-w-0 max-xs:w-full" value={f.tipo} onChange={(x) => poner({ tipo: x.target.value })}>
          <option value="">Préstamos y avances</option>{TIPOS_PRESTAMO.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Filtro>
        <span className="flex-1" />
        {permisos.editar && <Boton variante="primary" icono="hand-coins" onClick={() => setNuevo(true)}>Nuevo préstamo</Boton>}
      </div>
      {error && !l ? <Vacio error icono="wifi-off" titulo="No se pudieron cargar los préstamos" detalle={String(error)} />
        : !l ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
        : !l.filas.length ? <Vacio icono="hand-coins" titulo={f.estado === 'vigentes' ? 'No hay préstamos vigentes' : 'Ninguno con ese filtro'}
            detalle="Préstamos sin intereses en cuotas quincenales y avances que se descuentan enteros la quincena siguiente."
            extra={permisos.editar ? <Boton variante="primary" tamano="sm" icono="hand-coins" onClick={() => setNuevo(true)}>Nuevo préstamo</Boton> : undefined} />
        : <Tabla etiqueta="Préstamos y avances" cols={COLS} cabeceras={['Empleado', 'Tipo', { texto: 'Monto', num: true }, { texto: 'Saldo', num: true }, 'Próxima cuota', 'Estado']}
            paginacion={l.total > l.porPagina ? <Paginacion pagina={f.p} paginas={Math.ceil(l.total / l.porPagina)} total={l.total} desde={(f.p - 1) * l.porPagina + 1}
              hasta={Math.min(f.p * l.porPagina, l.total)} onIr={(p) => setF((a) => ({ ...a, p }))} /> : undefined}>
          {l.filas.map((p) => (
            <div key={p.id} role="row" className="ck-fila">
              <div className="ck-fila__main ck-fila__t" role="cell"><button type="button" className="ck-link text-left font-semibold" onClick={() => setAbierto(p.id)}>{p.empleado}</button>
                <small><span className="ck-code">{p.codigo}</span>{p.motivo && ` · ${p.motivo}`}</small></div>
              <Celda etiqueta="Tipo"><b>{nombreDe(TIPOS_PRESTAMO, p.tipo)}</b><small>{p.tipo === 'avance' ? 'Una quincena' : `${nf(p.cobradas)} de ${nf(p.cuotas)} cuotas`}</small></Celda>
              <Celda etiqueta="Monto" num><span>{money(p.monto)}</span></Celda>
              <Celda etiqueta="Saldo" num><b>{money(p.saldo)}</b></Celda>
              <Celda etiqueta="Próxima cuota">{p.proxima ? <><b className="tabular-nums">{money(p.cuota)}</b><small>{nombreQuincena(p.proxima)}</small></> : <span className="text-muted-foreground">Ninguna</span>}</Celda>
              <Celda etiqueta="Estado"><EstadoPre e={p.estado} /></Celda>
              <div className="ck-fila__acts" role="cell"><BotonIcono icono="panel-right" etiqueta={`Abrir el préstamo de ${p.empleado}`} onClick={() => setAbierto(p.id)} /></div>
            </div>))}
        </Tabla>}
      {permisos.editar && <ModalPrestamo abierto={nuevo} onCerrar={() => setNuevo(false)} />}
      <PanelPrestamo id={abierto} permisos={permisos} onCerrar={() => setAbierto(null)} />
    </section>
  );
}
