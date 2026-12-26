import type { ProduccionRep } from '@ecovita/shared';
import { Insignia } from '@/components/ecognia/Insignias';
import type { Tono } from '@/components/ecognia/tonos';
import { nf } from '@/kit';
import { DETALLE, NEG } from './clases';
import { Abrir, TablaRep, type ColRep } from './TablaRep';
import { rd } from './piezas';

/** Tablas de Producción y caja (rep-4) con la tabla del kit (TablaRep). */
type Col<T> = ColRep<T>;
const din = (v: number | null) => (v === null ? '—' : rd(v));
const ESTADO: Record<string, [string, Tono]> = { abierta: ['Abierta', 'info'], por_aprobar: ['Por aprobar', 'aviso'], revision: ['En revisión', 'aviso'], cerrada: ['Cerrada', 'ok'] };
const fh = (s: string | null) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)} ${s.slice(11, 16)}` : '—');

export function TablaProduccion({ d }: { d: ProduccionRep }) {
  // hon-4c: con los honorarios (si los ve) suma su honorario y lo que le queda a la clínica
  const conHon = d.medicos.some((m) => m.honorario != null);
  if (d.vista === 'medicos') return <TablaRep titulo="Producción por médico" filas={d.medicos} llave={(m) => m.id ?? 0} cols={[
    ['Médico', (m) => <>{m.nombre}<small className={DETALLE}>{m.estudios.slice(0, 3).map((e) => `${e.nombre} (${nf(e.n)})`).join(' · ')}{m.estudios.length > 3 ? ` · +${m.estudios.length - 3}` : ''}</small></>],
    ['Cobros', (m) => nf(m.n), true], ['Total', (m) => <b>{rd(m.total)}</b>, true], ['Del total', (m) => `${nf(m.pct, 1)} %`, true],
    ...(conHon ? [['Honorario', (m) => <>{din(m.honorario ?? null)}{m.estimado && <small className={DETALLE}>Con estimado</small>}</>, true],
      ['Para la clínica', (m) => <b>{din(m.clinica ?? null)}</b>, true]] as Col<ProduccionRep['medicos'][number]>[] : [])]}
    accion={(m) => (m.id ? <Abrir to={`/medicos/${m.id}`} icono="stethoscope">Médico</Abrir> : null)} />;
  if (d.vista === 'margen') return <TablaRep titulo="Margen por estudio" filas={d.margen} llave={(x, i) => `${x.item_id ?? x.nombre}-${i}`} cols={[
    ['Estudio', (x) => <>{x.nombre}{!x.con_receta && <small className={DETALLE}>Sin receta de insumos</small>}</>], ['Veces', (x) => nf(x.n), true], ['Cobrado', (x) => rd(x.cobrado), true],
    ['Insumos', (x) => (x.con_receta ? rd(x.insumos) : '—'), true], ['Honorarios', (x) => <>{din(x.honorarios)}{x.honorarios_estimado && <small className={DETALLE}>Con estimado</small>}</>, true], ['Margen', (x) => <b>{rd(x.margen)}</b>, true],
    ['%', (x) => (x.margen_pct === null ? '—' : `${nf(x.margen_pct, 1)} %`), true]]}
    accion={(x) => (x.item_id ? <Abrir to="/inventario?insumos=1" icono="package">Insumos</Abrir> : null)} />;
  if (d.vista === 'turnos') return <TablaRep titulo="Cierres de caja" filas={d.turnos} llave={(t) => t.id} cols={[
    ['Turno', (t) => <>{t.numero}<small className={DETALLE}>{t.cajero} · {t.caja}</small></>], ['Abierto · cerrado', (t) => <>{fh(t.abierta)}<small className={DETALLE}>{fh(t.cerrada)}</small></>],
    ['Esperado', (t) => din(t.esperado), true], ['Contado', (t) => din(t.contado), true],
    ['Diferencia', (t) => (t.diferencia === null ? '—' : <b className={t.fuera ? NEG : undefined}>{rd(t.diferencia)}{t.reconteos ? <small className={DETALLE}>{t.reconteos} reconteo(s)</small> : null}</b>), true],
    ['Estado', (t) => { const [e, tono] = ESTADO[t.estado] ?? [t.estado, 'neutro' as Tono]; return <><Insignia tono={tono}>{e}</Insignia>{t.aprobada_por && <small className={DETALLE}>Aprobó {t.aprobada_por}</small>}</>; }]]}
    accion={() => <Abrir to="/ventas/caja" icono="banknote">Caja</Abrir>} />;
  return <TablaRep titulo="Cobros por método" filas={d.metodos} llave={(m) => m.metodo} cols={[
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
