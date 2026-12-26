import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { TIPO_MOV_CUENTA, type LadoEstado, type MovCuenta } from '@ecovita/shared';
import { CajaIcono } from '@/components/ecognia/Insignias';
import { AccionesCabecera, Alternar, Boton, BotonEnlace, CabeceraPagina, Cargando, Celda, CeldaPrincipal, Codigo, Fecha, Fila, Icono, Lista, Pagina, Tabla, Tarjeta, Vacio, toast } from '@/kit';
import { cn } from '@/lib/utils';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/**
 * Estado de cuenta de un contacto (fin-7c2, /contactos/:id/estado): por cobrar (facturas y cobros) y por pagar (compras,
 * pagos y gastos) entre dos fechas, con saldo inicial, saldo corrido, lo vencido y la antigüedad; cada movimiento abre su
 * documento. Imprimir (la hoja sale limpia) y descargar CSV (queda en la bitácora). URL: ?desde ?hasta.
 */
const hoy = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
const din = (n: number) => `RD$ ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fd = (f: string) => new Date(`${f}T12:00`).toLocaleDateString('es-DO', { day: '2-digit', month: 'short', year: 'numeric' });
const TRAMOS = [['por_vencer', 'Por vencer'], ['d0_30', '0–30'], ['d31_60', '31–60'], ['d61_90', '61–90'], ['d90', '+90']] as const;
const RANGOS: [string, string, () => string][] = [['anio', 'Este año', () => `${hoy().slice(0, 4)}-01-01`], ['90', '90 días', () => new Date(Date.now() - 94 * 86400_000).toISOString().slice(0, 10)], ['todo', 'Todo', () => '2000-01-01']];

const COLS = '9rem minmax(14rem, 2fr) 9rem 9rem 9rem';
/** Cajita de una cifra del resumen; la del saldo al corte lleva el acento y la de lo vencido, rojo si hay. */
const CAJA = 'grid min-w-0 gap-0.5 rounded-lg border border-border px-3 py-2 [&>small]:text-xs [&>small]:text-muted-foreground [&>b]:truncate [&>b]:tabular-nums';

function Lado({ titulo, icono, r, movs }: { titulo: string; icono: string; r: LadoEstado; movs: MovCuenta[] }) {
  const ir = useNavigate();
  return (
    <Tarjeta como="section" clase="gap-4 print:break-inside-avoid print:shadow-none" aria-label={titulo}>
      <h2 className="m-0 flex items-center gap-2 text-base font-bold text-foreground [&_svg]:size-5 [&_svg]:text-primary"><Icono n={icono} /> {titulo}</h2>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
        {([['Saldo inicial', r.inicial], ['Cargos', r.cargos], ['Abonos', r.abonos], ['Saldo al corte', r.final], ['Vencido', r.vencido]] as const).map(([t, v], i) => (
          <span key={t} className={cn(CAJA, i === 3 && 'border-primary bg-primary/7 [&>b]:text-primary', i === 4 && v > 0 && '[&>b]:text-destructive-texto')}><small>{t}</small><b>{din(v)}</b></span>))}
      </div>
      {r.final > 0.004 && <div className="grid grid-cols-2 gap-2 md:grid-cols-5" aria-label="Antigüedad de lo abierto">
        {TRAMOS.map(([k, l]) => <span key={k} className={cn(CAJA, 'border-dashed', (k === 'd61_90' || k === 'd90') && r.tramos[k] > 0 && '[&>b]:text-destructive-texto')}><small>{l} días</small><b>{din(r.tramos[k])}</b></span>)}
      </div>}
      {!movs.length ? <p className="m-0 text-sm text-muted-foreground">Sin movimientos en estas fechas.</p> : (
        <Lista etiqueta={`Movimientos ${titulo}`}>
          <Tabla etiqueta={`Movimientos ${titulo}`} cols={COLS} acciones={false} cabeceras={['Fecha', 'Documento', { texto: 'Cargo', num: true }, { texto: 'Abono', num: true }, { texto: 'Saldo', num: true }]}>
            {movs.map((m, i) => { const [t, ic] = TIPO_MOV_CUENTA[m.tipo]; return (
              <Fila key={`${m.tipo}${m.documento}${i}`} onAbrir={m.ruta ? () => ir(m.ruta!) : undefined}>
                <Celda etiqueta="Fecha"><b>{fd(m.fecha)}</b>{m.vence && m.abierto > 0 && <small className={cn('text-xs', m.vence < hoy() ? 'font-semibold text-destructive-texto' : 'text-muted-foreground')}>Vence {fd(m.vence)}</small>}</Celda>
                <CeldaPrincipal inicio={<CajaIcono icono={ic} />} nombre={<>{t} <Codigo>{m.documento}</Codigo></>}
                  onAbrir={m.ruta ? () => ir(m.ruta!) : undefined} detalle={<small>{m.detalle}{m.abierto > 0.004 ? ` · abierto ${din(m.abierto)}` : ''}</small>} />
                <Celda etiqueta="Cargo" num>{m.cargo ? din(m.cargo) : '—'}</Celda>
                <Celda etiqueta="Abono" num><span className={m.abono ? 'text-ok-texto' : undefined}>{m.abono ? din(m.abono) : '—'}</span></Celda>
                <Celda etiqueta="Saldo" num><b>{din(m.saldo)}</b></Celda>
              </Fila>); })}
          </Tabla>
        </Lista>
      )}
    </Tarjeta>
  );
}

export default function EstadoCuenta() {
  const id = Number(useParams().id) || 0, [sp, setSp] = useSearchParams();
  const hasta = sp.get('hasta') ?? hoy(), desde = sp.get('desde') ?? `${hasta.slice(0, 4)}-01-01`, [oc, setOc] = useState(false);
  const k = api.claveEstado(id, desde, hasta), { datos: e, error } = useConsulta(k, () => api.estado(k), { mantener: true });
  const poner = (d: string, h: string) => setSp({ desde: d, hasta: h }, { replace: true });
  const rango = RANGOS.find(([, , f]) => f() === desde && hasta === hoy())?.[0] ?? '';
  const csv = async () => { setOc(true); try { await api.bajarEstadoCsv(id, desde, hasta); } catch (x) { toast('error', (x as Error).message); } finally { setOc(false); } };
  return (
    <Pagina clase="ctb-hoja">
      <CabeceraPagina icono="file-text" titulo="Estado de cuenta"
        sub={e ? <><b>{e.contacto.nombre}</b>{e.contacto.rnc && ` · RNC ${e.contacto.rnc}`} · del {fd(desde)} al {fd(hasta)}</> : 'Cargando…'}
        acciones={<AccionesCabecera className="print:hidden" celular={[{ ico: 'arrow-left', txt: 'Contactos', href: '/contactos' }, e && { ico: 'download', txt: 'CSV', fn: () => void csv() }]}>
          <BotonEnlace variante="ghost" icono="arrow-left" href="/contactos">Contactos</BotonEnlace>
          <Boton variante="ghost" icono="printer" data-principal="" disabled={!e} onClick={() => window.print()}>Imprimir</Boton>
          <Boton variante="ghost" icono="download" ocupado={oc} disabled={!e} onClick={() => void csv()}>CSV</Boton>
        </AccionesCabecera>} />
      <section className="flex flex-wrap items-end gap-4 print:hidden" aria-label="Fechas">
        <Alternar etiqueta="Rango" valor={rango} onCambiar={(v) => { const r = RANGOS.find(([x]) => x === v); if (r) poner(r[2](), hoy()); }} opciones={RANGOS.map(([v, t]) => ({ valor: v, etiqueta: t }))} />
        <Fecha etiqueta="Desde" className="w-full sm:w-56" max={hasta} valor={desde} onCambiar={(v) => v && poner(v, hasta)} />
        <Fecha etiqueta="Hasta" className="w-full sm:w-56" min={desde} max={hoy()} valor={hasta} onCambiar={(v) => v && poner(desde, v)} />
      </section>
      {error && !e ? <Vacio error icono="circle-x" titulo="No se pudo cargar" detalle={String(error)} />
        : !e ? <Cargando n={3} /> : <>
          {e.cobrar && <Lado titulo="Por cobrar (nos debe)" icono="hand-coins" r={e.cobrar} movs={e.movimientos.filter((m) => m.lado === 'cobrar')} />}
          {e.pagar && <Lado titulo="Por pagar (le debemos)" icono="hourglass" r={e.pagar} movs={e.movimientos.filter((m) => m.lado === 'pagar')} />}
          {!e.cobrar && !e.pagar && <Vacio icono="file-text" titulo="Sin movimientos que puedas ver" />}
        </>}
    </Pagina>
  );
}
