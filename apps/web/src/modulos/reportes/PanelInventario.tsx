import { Link, useSearchParams } from 'react-router-dom';
import { sinFormula, type ConciliacionInv, type KpiRep, type TipoRepInv } from '@ecovita/shared';
import { Boton, Icono, nf, toast, Cargando, Codigo, Fecha } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { api } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import { guardar } from '../docmed/pdf/bytes';
import { Kpi, rd, Tarjeta, Vacio, ErrorRep, Enlace, ENLACES } from './piezas';
import { CIFRAS, NOTA, SIN_DATOS, RENGLONES, RENGLON, NEG, DETALLE, CONC, CONC_OK, CONC_MAL, CTA, CTA_ON, AVISO } from './clases';
import { Abrir, TablaRep } from './TablaRep';
import { cn } from '@/lib/utils';

/**
 * Pestaña Inventario (rep-3, como «Conciliación de inventario» de Kontab): el valor del almacén al corte (kardex, costo
 * promedio) contra el saldo de las cuentas de inventario en la contabilidad, la diferencia y su detalle por almacén y
 * por artículo. Los demás reportes del inventario viven en Inventario y se abren desde aquí (no se copian).
 */
const hoy = () => new Date(Date.now() - 4 * 3_600_000).toISOString().slice(0, 10);
const money = (v: number): KpiRep => ({ v, prev: null, delta: null, serie: null, fmt: 'money', inv: false });
const OTROS: [TipoRepInv, string, string, string][] = [['vencimientos', 'Lotes por vencer', 'Lo que vence primero, por lote y almacén', 'calendar-clock'],
  ['existencias', 'Existencias valorizadas', 'Cantidad, costo promedio y valor de cada artículo', 'boxes'], ['consumo', 'Consumo por área', 'Lo que gastó cada área o estudio en el período', 'building-2'],
  ['reposicion', 'Reposición', 'Lo que está bajo el mínimo y cuánto pedir', 'shopping-cart'], ['movimientos', 'Movimientos', 'Entradas, salidas y transferencias con su comprobante', 'arrow-left-right'],
  ['conteo', 'Hoja de conteo', 'Para el conteo físico, con o sin cantidades', 'clipboard-check']];
const csvCelda = (x: unknown) => { const s = sinFormula(x); return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

export function PanelInventario() {
  const { puede } = useAuth(), [sp, setSp] = useSearchParams();
  const corte = /^\d{4}-\d{2}-\d{2}$/.test(sp.get('corte') ?? '') ? sp.get('corte')! : hoy(), cuentas = sp.get('cuentas') ?? '';
  const clave = `/api/reportes/inventario?${new URLSearchParams({ corte, ...(cuentas ? { cuentas } : {}) })}`;
  const { datos: d, error } = useConsulta(clave, () => api<ConciliacionInv>(clave, { cache: 'no-store' }), { mantener: true, activa: puede('puede_ver_inventario') });
  const poner = (k: string, v: string) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); setSp(n, { replace: true }); };
  const alternar = (id: number) => {
    const sel = new Set((d?.cuentas ?? []).filter((c) => c.elegida).map((c) => c.id));
    if (sel.has(id)) sel.delete(id); else sel.add(id);
    poner('cuentas', [...sel].join(',') || '0');
  };
  const csv = () => {
    if (!d) return;
    const filas: unknown[][] = [[`Conciliación de inventario al ${corte}`], ['Valor del almacén', d.valor_almacen], ...(d.saldo_contable !== null ? [['Saldo contable', d.saldo_contable], ['Diferencia', d.diferencia]] : []), [],
      ['Código', 'Artículo', 'Categoría', 'Unidad', 'Cantidad', 'Costo promedio', 'Valor'], ...d.filas.map((f) => [f.codigo, f.nombre, f.categoria, f.unidad, f.cantidad, f.costo, f.valor])];
    guardar(new Blob(['﻿' + filas.map((r) => r.map(csvCelda).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' }), `conciliacion_inventario_${corte}.csv`);
    void api('/api/reportes/csv_inventario', { method: 'POST', body: JSON.stringify({ corte }) }).catch(() => undefined);
    toast('ok', 'CSV generado.');
  };

  if (!puede('puede_ver_inventario')) return <Vacio txt="Los reportes del inventario piden «Ver inventario»." />;
  const dif = d?.diferencia ?? null, cuadra = dif !== null && Math.abs(dif) < 1;
  return <>
    <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
      <Fecha etiqueta="Corte al" className="w-full sm:w-56" max={hoy()} valor={corte} onCambiar={(v) => poner('corte', v)} />
      <Boton variante="ghost" tamano="sm" icono="download" disabled={!d} onClick={csv}>CSV</Boton>
    </div>
    {error && <ErrorRep txt={error} />}
    {!d ? <Cargando n={2} /> : <>
      <div className={CIFRAS}>
        <Kpi etiqueta="Valor del almacén" icono="warehouse" k={money(d.valor_almacen)} nota={`${nf(d.filas.length)} artículos con existencia`} />
        {d.saldo_contable !== null && <Kpi etiqueta="Saldo contable" icono="calculator" k={money(d.saldo_contable)} nota={`${d.cuentas.filter((c) => c.elegida).length} cuenta(s) de inventario`} />}
        {dif !== null && <div className={cn(CONC, cuadra ? CONC_OK : CONC_MAL)} role="status"><Icono n={cuadra ? 'circle-check-big' : 'scale'} />
          <span><small>{cuadra ? 'Cuadra' : dif > 0 ? 'El almacén vale más' : 'La contabilidad dice más'}</small><b>{rd(dif)}</b><em>Diferencia al {corte.split('-').reverse().join('/')}</em></span></div>}
        {d.saldo_contable === null && <div className={CONC}><Icono n="lock" /><span><small>Contabilidad</small><em>El saldo contable pide «Ver contabilidad».</em></span></div>}
      </div>
      {d.saldo_contable !== null && <Tarjeta icono="list-checks" titulo="Cuentas de inventario" hint="Elige las que se concilian (por defecto, las que se llaman «inventario»)">
        {d.cuentas.length ? <div className="grid grid-cols-rp-cuentas gap-2" role="group" aria-label="Cuentas que se concilian">{d.cuentas.map((c) => (
          <button key={c.id} type="button" className={cn(CTA, c.elegida && CTA_ON)} aria-pressed={c.elegida} onClick={() => alternar(c.id)}>
            <Icono n={c.elegida ? 'square-check' : 'square'} /><span><b>{c.nombre}</b>{c.codigo && <Codigo clase="self-start">{c.codigo}</Codigo>}</span><em>{rd(c.saldo)}</em></button>))}</div>
          : <p className={SIN_DATOS}>No hay cuentas de activo de inventario en el catálogo. Créala en Contabilidad › Catálogo de cuentas.</p>}
      </Tarjeta>}
      {(d.sin_costo > 0 || d.negativos > 0 || d.movs_despues > 0) && <ul className="m-0 grid list-none gap-2 p-0">
        {d.sin_costo > 0 && <li className={cn(AVISO, '[&>svg]:text-aviso-texto')}><Icono n="triangle-alert" /> {nf(d.sin_costo)} artículo(s) con existencia y sin costo: valen RD$ 0 en el almacén.</li>}
        {d.negativos > 0 && <li className={cn(AVISO, '[&>svg]:text-aviso-texto')}><Icono n="triangle-alert" /> {nf(d.negativos)} artículo(s) quedan en negativo al corte: revisa su kardex.</li>}
        {d.movs_despues > 0 && <li className={AVISO}><Icono n="info" /> {nf(d.movs_despues)} movimiento(s) posteriores al corte se descontaron para llegar al valor de esa fecha.</li>}
      </ul>}
      {d.almacenes.length > 1 && <Tarjeta icono="building-2" titulo="Por almacén">
        <ul className={RENGLONES}>{d.almacenes.map((a) => <li key={a.id} className={RENGLON}><span>{a.nombre}<small>{nf(a.articulos)} artículos</small></span><b>{rd(a.valor)}</b></li>)}</ul></Tarjeta>}
      <TablaConc d={d} />
      <Tarjeta icono="file-chart-column" titulo="Más reportes del inventario" hint={<>Se abren en Inventario, con sus filtros y su PDF</>}>
        <div className={ENLACES}>{OTROS.map(([t, n, s, i]) => <Enlace key={t} to={`/inventario?reporte=${t}`} icono={i} titulo={n} sub={s} />)}</div>
      </Tarjeta>
      <p className={NOTA}><Icono n="info" /> Valor del almacén = existencia al corte × costo promedio (el de hoy menos lo que entró o salió después). Saldo contable = saldo de apertura + asientos confirmados hasta el corte. Una diferencia suele ser una compra o un consumo que se registró en un lado y no en el otro.</p>
    </>}
  </>;
}

function TablaConc({ d }: { d: ConciliacionInv }) {
  return <TablaRep titulo="Detalle por artículo" filas={d.filas} llave={(f) => f.id} vacio="Sin existencias al corte" cols={[
    ['Artículo', (f) => <>{f.nombre}<small className={DETALLE}>{[f.codigo, f.categoria].filter(Boolean).join(' · ')}</small></>],
    ['Cantidad', (f) => <span className={f.cantidad < 0 ? NEG : undefined}>{nf(f.cantidad, 2)} {f.unidad}</span>, true],
    ['Costo promedio', (f) => (f.costo ? rd(f.costo) : '—'), true], ['Valor', (f) => <b>{rd(f.valor)}</b>, true]]}
    accion={(f) => <Abrir to={`/inventario?id=${f.id}`} icono="history">Kardex</Abrir>} />;
}
