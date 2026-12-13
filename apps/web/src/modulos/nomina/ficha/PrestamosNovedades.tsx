import { TIPOS_PRESTAMO, nombreDe, nombreQuincena } from '@ecovita/shared';
import { Celda, Icono, Tabla, money } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { claveNovedades, clavePrestamos, novedades, prestamos, type FiltrosNovedades, type FiltrosPrestamos } from '../api';
import { APOYO, TITULO } from '../clases';
import { EstadoNov, EstadoPre } from '../novedades/comun';

/**
 * «Préstamos y novedades» en la ficha del empleado (nom-2, §3.4): sus préstamos con el saldo y sus últimas novedades.
 * Para registrar o aprobar se va a las pestañas Préstamos y Novedades (ahí están los permisos y el flujo completo).
 */
const COLS_P = 'minmax(9rem, 1fr) minmax(7rem, .8fr) minmax(7rem, .8fr) minmax(7rem, .8fr)';
const COLS_N = 'minmax(10rem, 1.2fr) minmax(10rem, 1.2fr) minmax(7rem, .8fr) minmax(7rem, .8fr)';

export function PrestamosNovedades({ empleado }: { empleado: number }) {
  const fp: FiltrosPrestamos = { estado: '', tipo: '', empleado: String(empleado), p: 1 };
  const fn: FiltrosNovedades = { quincena: '', estado: '', concepto: '', empleado: String(empleado), p: 1 };
  const { datos: lp } = useConsulta(clavePrestamos(fp), () => prestamos(fp));
  const { datos: ln } = useConsulta(claveNovedades(fn), () => novedades(fn));
  const saldo = lp?.filas.filter((p) => p.estado === 'activo').reduce((s, p) => s + p.saldo, 0) ?? 0;
  return (
    <div className="ck-apilado">
      <h3 className={TITULO}><Icono n="hand-coins" /> Préstamos y avances{saldo > 0 && ` · debe ${money(saldo)}`}</h3>
      {!lp ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div> : lp.filas.length ? (
        <Tabla etiqueta="Préstamos del empleado" cols={COLS_P} cabeceras={['Tipo', { texto: 'Monto', num: true }, { texto: 'Saldo', num: true }, 'Estado']} acciones={false}>
          {lp.filas.map((p) => (
            <div key={p.id} role="row" className="ck-fila">
              <div className="ck-fila__main ck-fila__t" role="cell"><b>{nombreDe(TIPOS_PRESTAMO, p.tipo)}</b><small>{p.proxima ? `Próxima: ${nombreQuincena(p.proxima)}` : p.motivo}</small></div>
              <Celda etiqueta="Monto" num><span>{money(p.monto)}</span></Celda>
              <Celda etiqueta="Saldo" num><b>{money(p.saldo)}</b></Celda>
              <Celda etiqueta="Estado"><EstadoPre e={p.estado} /></Celda>
            </div>))}
        </Tabla>
      ) : <p className={APOYO}>No tiene préstamos ni avances.</p>}
      <h3 className={TITULO}><Icono n="clipboard-list" /> Novedades</h3>
      {!ln ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div> : ln.filas.length ? (
        <Tabla etiqueta="Novedades del empleado" cols={COLS_N} cabeceras={['Concepto', 'Quincena', { texto: 'Monto', num: true }, 'Estado']} acciones={false}>
          {ln.filas.map((n) => (
            <div key={n.id} role="row" className="ck-fila">
              <div className="ck-fila__main ck-fila__t" role="cell"><b>{n.concepto}</b>{n.motivo && <small>{n.motivo}</small>}</div>
              <Celda etiqueta="Quincena">{nombreQuincena(n.desde)}{n.repeticion === 'fija' && <small>Cada quincena</small>}</Celda>
              <Celda etiqueta="Monto" num><span>{n.tipo === 'descuento' ? '−' : ''}{money(n.monto)}</span></Celda>
              <Celda etiqueta="Estado"><EstadoNov e={n.estado} /></Celda>
            </div>))}
        </Tabla>
      ) : <p className={APOYO}>No tiene novedades registradas.</p>}
    </div>
  );
}
