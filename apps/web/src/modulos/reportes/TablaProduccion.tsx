import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { ProduccionRep } from '@ecovita/shared';
import { Icono, nf } from '@/kit';
import { rd } from './piezas';

/** Tablas de Producción y caja (rep-4) con la lista del kit (`.ck-lista` + `.ck-filas`, título «Acciones»). */
type Col<T> = [string, (x: T) => ReactNode, boolean?];
const din = (v: number | null) => (v === null ? '—' : rd(v));
const ESTADO: Record<string, [string, string]> = { abierta: ['Abierta', 'info'], por_aprobar: ['Por aprobar', 'warn'], revision: ['En revisión', 'warn'], cerrada: ['Cerrada', 'ok'] };
const fh = (s: string | null) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)} ${s.slice(11, 16)}` : '—');

function Tabla<T>({ titulo, filas, cols, llave, accion }: { titulo: string; filas: T[]; cols: Col<T>[]; llave: (x: T, i: number) => string | number; accion?: (x: T) => ReactNode }) {
  if (!filas.length) return <section className="ck-card ck-lista"><div className="ck-empty"><div className="ck-empty__t">Sin datos en este período</div></div></section>;
  return (
    <section className="ck-card ck-lista" aria-label={titulo}>
      <div className="ck-filas-cont"><div className="ck-filas is-sinchk rp-filas" role="table" style={{ ['--n' as string]: cols.length }}>
        <div className="ck-fila is-cab" role="row">{cols.map(([t, , n]) => <span key={t} role="columnheader" className={n ? 'rp-num' : ''}>{t}</span>)}<span role="columnheader" className="ck-fila__acts">Acciones</span></div>
        {filas.map((x, i) => (
          <div key={llave(x, i)} className="ck-fila" role="row">
            {cols.map(([t, val, n]) => <div key={t} className={`ck-fila__t${n ? ' rp-num' : ''}`} role="cell"><span className="ck-fila__lbl">{t}</span><span>{val(x)}</span></div>)}
            <div className="ck-fila__acts" role="cell">{accion?.(x) ?? <span className="rp-vacio-acc">—</span>}</div>
          </div>))}
      </div></div>
    </section>);
}

export function TablaProduccion({ d }: { d: ProduccionRep }) {
  // hon-4c: con los honorarios (si los ve) suma su honorario y lo que le queda a la clínica
  const conHon = d.medicos.some((m) => m.honorario != null);
  if (d.vista === 'medicos') return <Tabla titulo="Producción por médico" filas={d.medicos} llave={(m) => m.id ?? 0} cols={[
    ['Médico', (m) => <>{m.nombre}<small>{m.estudios.slice(0, 3).map((e) => `${e.nombre} (${nf(e.n)})`).join(' · ')}{m.estudios.length > 3 ? ` · +${m.estudios.length - 3}` : ''}</small></>],
    ['Cobros', (m) => nf(m.n), true], ['Total', (m) => <b>{rd(m.total)}</b>, true], ['Del total', (m) => `${nf(m.pct, 1)} %`, true],
    ...(conHon ? [['Honorario', (m) => <>{din(m.honorario ?? null)}{m.estimado && <small>Con estimado</small>}</>, true],
      ['Para la clínica', (m) => <b>{din(m.clinica ?? null)}</b>, true]] as Col<ProduccionRep['medicos'][number]>[] : [])]}
    accion={(m) => (m.id ? <Link className="ck-btn ck-btn--ghost ck-btn--sm" to={`/medicos/${m.id}`}><Icono n="stethoscope" /> Médico</Link> : null)} />;
  if (d.vista === 'margen') return <Tabla titulo="Margen por estudio" filas={d.margen} llave={(x, i) => `${x.item_id ?? x.nombre}-${i}`} cols={[
    ['Estudio', (x) => <>{x.nombre}{!x.con_receta && <small>Sin receta de insumos</small>}</>], ['Veces', (x) => nf(x.n), true], ['Cobrado', (x) => rd(x.cobrado), true],
    ['Insumos', (x) => (x.con_receta ? rd(x.insumos) : '—'), true], ['Honorarios', (x) => <>{din(x.honorarios)}{x.honorarios_estimado && <small>Con estimado</small>}</>, true], ['Margen', (x) => <b>{rd(x.margen)}</b>, true],
    ['%', (x) => (x.margen_pct === null ? '—' : `${nf(x.margen_pct, 1)} %`), true]]}
    accion={(x) => (x.item_id ? <Link className="ck-btn ck-btn--ghost ck-btn--sm" to="/inventario?insumos=1"><Icono n="package" /> Insumos</Link> : null)} />;
  if (d.vista === 'turnos') return <Tabla titulo="Cierres de caja" filas={d.turnos} llave={(t) => t.id} cols={[
    ['Turno', (t) => <>{t.numero}<small>{t.cajero} · {t.caja}</small></>], ['Abierto · cerrado', (t) => <>{fh(t.abierta)}<small>{fh(t.cerrada)}</small></>],
    ['Esperado', (t) => din(t.esperado), true], ['Contado', (t) => din(t.contado), true],
    ['Diferencia', (t) => (t.diferencia === null ? '—' : <b className={t.fuera ? 'rp-neg' : ''}>{rd(t.diferencia)}{t.reconteos ? <small>{t.reconteos} reconteo(s)</small> : null}</b>), true],
    ['Estado', (t) => { const [e, tono] = ESTADO[t.estado] ?? [t.estado, '']; return <><span className={`ck-tag ck-tag--${tono}`}>{e}</span>{t.aprobada_por && <small>Aprobó {t.aprobada_por}</small>}</>; }]]}
    accion={() => <Link className="ck-btn ck-btn--ghost ck-btn--sm" to="/ventas/caja"><Icono n="banknote" /> Caja</Link>} />;
  return <Tabla titulo="Cobros por método" filas={d.metodos} llave={(m) => m.metodo} cols={[
    ['Método', (m) => m.metodo], ['Cobros', (m) => nf(m.n), true], ['Total', (m) => <b>{rd(m.total)}</b>, true], ['Del total', (m) => `${nf(m.pct, 1)} %`, true]]} />;
}

/** Filas del CSV de la vista. */
export function filasCsv(d: ProduccionRep): unknown[][] {
  if (d.vista === 'medicos') {
    const h = d.medicos.some((m) => m.honorario != null);
    return [['Médico', 'Cobros', 'Total', '% del total', ...(h ? ['Honorario', 'Honorario estimado', 'Para la clínica'] : [])],
      ...d.medicos.map((m) => [m.nombre, m.n, m.total, m.pct, ...(h ? [m.honorario ?? '', m.estimado ? 'Sí' : 'No', m.clinica ?? ''] : [])])];
  }
  if (d.vista === 'margen') return [['Estudio', 'Veces', 'Cobrado', 'Insumos', 'Honorarios', 'Honorario estimado', 'Margen', 'Margen %'],
    ...d.margen.map((x) => [x.nombre, x.n, x.cobrado, x.con_receta ? x.insumos : '', x.honorarios ?? '', x.honorarios_estimado ? 'Sí' : 'No', x.margen, x.margen_pct ?? ''])];
  if (d.vista === 'turnos') return [['Turno', 'Cajero', 'Caja', 'Abierto', 'Cerrado', 'Estado', 'Fondo', 'Esperado', 'Contado', 'Diferencia', 'Fuera de tolerancia', 'Reconteos', 'Aprobó'],
    ...d.turnos.map((t) => [t.numero, t.cajero, t.caja, t.abierta, t.cerrada ?? '', t.estado, t.fondo, t.esperado ?? '', t.contado ?? '', t.diferencia ?? '', t.fuera ? 'Sí' : 'No', t.reconteos, t.aprobada_por])];
  return [['Método', 'Cobros', 'Total', '% del total'], ...d.metodos.map((m) => [m.metodo, m.n, m.total, m.pct]), [], ['Moneda', 'Cobros', 'Total', 'En pesos'],
    ...d.extranjero.map((x) => [x.moneda, x.n, x.total, x.pesos]), [], ['Devoluciones (notas de crédito)', d.devoluciones.n, d.devoluciones.total]];
}
