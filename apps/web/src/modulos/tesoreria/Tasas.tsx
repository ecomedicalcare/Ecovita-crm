import { useState } from 'react';
import type { MonedaExt } from '@ecovita/shared';
import { Alternar, Boton, BotonIcono, Campo, CampoControl, Cargando, Celda, CeldaAcciones, CeldaPrincipal, Fecha, Fila, Icono, Lista, Seleccion, Tabla, Tarjeta, confirmar, toast } from '@/kit';
import { CajaIcono, Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { NOTA, SUB, TITULO } from './clases';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/**
 * Tesorería › Tasas de cambio (fin-7d2): la vigente del dólar y del euro (compra y venta, con cuánto cambió y de cuándo
 * es), registrar la del día (si ya existe, se actualiza) y el historial. Ventas usa la de venta vigente en la fecha de la
 * factura y la guarda en el documento.
 */
const hoy = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
const fd = (f: string) => new Date(`${f}T12:00`).toLocaleDateString('es-DO', { day: '2-digit', month: 'short', year: 'numeric' });
const t4 = (n: number) => n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
const COLS = '10rem 7rem 9rem 9rem minmax(10rem, 1fr) 5rem';
const FUENTE: Record<string, string> = { manual: 'Manual', bcrd: 'Banco Central', banco: 'Banco de la clínica' };

export function Tasas() {
  const { puede } = useAuth(), editar = puede('puede_editar_contabilidad');
  const { datos: d, error, recargar } = useConsulta('/api/tesoreria/tasas', api.tasas, { mantener: true });
  const [f, setF] = useState({ fecha: hoy(), moneda: 'USD' as MonedaExt, compra: '', venta: '', fuente: 'bcrd' }), [oc, setOc] = useState(false);
  const guardar = async () => {
    setOc(true);
    try { toast('ok', (await api.guardarTasa({ ...f, compra: Number(f.compra.replace(/,/g, '')), venta: Number(f.venta.replace(/,/g, '')) })).mensaje); setF({ ...f, compra: '', venta: '' }); await recargar(); }
    catch (e) { toast('error', (e as Error).message); } finally { setOc(false); }
  };
  const quitar = async (id: number, t: string) => {
    if (!(await confirmar({ title: `¿Quitar la tasa ${t}?`, text: 'Los documentos ya guardados conservan su tasa.', icon: 'warning', confirmButtonText: 'Quitar' })).isConfirmed) return;
    try { toast('ok', (await api.borrarTasa(id)).mensaje); await recargar(); } catch (e) { toast('error', (e as Error).message); }
  };
  if (error && !d) return <Tarjeta><Vacio caso="error" titulo="No se pudieron cargar las tasas" detalle={String(error)} onReintentar={recargar} /></Tarjeta>;
  return (
    <>
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2" aria-label="Tasas vigentes">
        {(['USD', 'EUR'] as MonedaExt[]).map((m) => { const a = d?.actual[m], dif = a && a.anterior ? a.venta - a.anterior : 0; return (
          <Tarjeta key={m} clase="flex items-center gap-4"><span className="grid size-12 flex-none place-items-center rounded-lg bg-primary/12 font-extrabold text-primary dark:text-primary-claro">{m === 'USD' ? 'US$' : '€'}</span>
            <div className="grid min-w-0 gap-1"><small className={SUB}>{m === 'USD' ? 'Dólar estadounidense' : 'Euro'}</small>
              {a ? <><b className="text-xl tabular-nums">RD$ {t4(a.venta)} <em className="text-xs font-semibold text-muted-foreground not-italic">venta</em></b>
                <span className="text-sm text-muted-foreground">Compra RD$ {t4(a.compra)} · {a.dias === 0 ? 'de hoy' : `del ${fd(a.fecha)}`}{dif ? <b className={dif > 0 ? 'text-destructive-texto' : 'text-ok-texto'}> {dif > 0 ? '▲' : '▼'} {t4(Math.abs(dif))}</b> : null}</span>
                {a.dias > 0 && <span className="inline-flex items-center gap-1 text-sm text-aviso-texto"><Icono n="triangle-alert" /> No hay tasa de hoy: se usa la del {fd(a.fecha)}.</span>}</>
                : <><b className="text-xl">Sin tasa</b><span className="text-sm text-muted-foreground">Regístrala para facturar en {m}.</span></>}</div></Tarjeta>); })}
      </section>
      {editar && <Tarjeta aria-label="Registrar tasa" apilada>
        <h2 className={TITULO}><Icono n="plus" /> Registrar la tasa del día</h2>
        <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2 xl:grid-cols-ts-tasa">
          <CampoControl etiqueta="Moneda"><Alternar etiqueta="Moneda" valor={f.moneda} onCambiar={(v) => setF({ ...f, moneda: v as MonedaExt })} opciones={[{ valor: 'USD', etiqueta: 'Dólar' }, { valor: 'EUR', etiqueta: 'Euro' }]} /></CampoControl>
          <Fecha etiqueta="Fecha" max={hoy()} valor={f.fecha} onCambiar={(v) => setF({ ...f, fecha: v })} />
          <Campo etiqueta="Compra (RD$)" inputMode="decimal" claseEntrada="tabular-nums" placeholder="0.0000" value={f.compra} onChange={(e) => setF({ ...f, compra: e.target.value.replace(/[^\d.,]/g, '') })} />
          <Campo etiqueta="Venta (RD$)" inputMode="decimal" claseEntrada="tabular-nums" placeholder="0.0000" value={f.venta} onChange={(e) => setF({ ...f, venta: e.target.value.replace(/[^\d.,]/g, '') })} />
          <Seleccion etiqueta="Fuente" valor={f.fuente} onCambiar={(v) => setF({ ...f, fuente: v })} opciones={Object.entries(FUENTE).map(([k, v]) => ({ valor: k, etiqueta: v }))} />
          <Boton variante="primary" icono="check" ocupado={oc} disabled={oc || !f.compra || !f.venta} onClick={() => void guardar()}>Guardar</Boton>
        </div>
        <p className={NOTA}>La tasa de referencia del día la publica el Banco Central (bancentral.gov.do). Si ya hay una para esa fecha y moneda, se reemplaza.</p>
      </Tarjeta>}
      <Lista etiqueta="Historial de tasas">
        {!d ? <Cargando clase="p-4" /> : !d.historial.length ? <Vacio icono="trending-up" titulo="Todavía no hay tasas" detalle="Registra la del día para facturar en dólares o euros." />
          : <Tabla etiqueta="Historial de tasas" cols={COLS} cabeceras={['Fecha', 'Moneda', { texto: 'Compra', num: true }, { texto: 'Venta', num: true }, 'Fuente']}>
            {d.historial.map((t) => <Fila key={t.id}>
              <CeldaPrincipal inicio={<CajaIcono icono="trending-up" tamano="lg" />} nombre={fd(t.fecha)} />
              <Celda etiqueta="Moneda"><Insignia tono="info">{t.moneda}</Insignia></Celda>
              <Celda etiqueta="Compra" num><span>{t4(t.compra)}</span></Celda>
              <Celda etiqueta="Venta" num><b>{t4(t.venta)}</b></Celda>
              <Celda etiqueta="Fuente"><span>{FUENTE[t.fuente] ?? t.fuente}</span>{t.por && <small className={SUB}>{t.por}</small>}</Celda>
              <CeldaAcciones>{editar && <BotonIcono icono="trash-2" tono="danger" etiqueta={`Quitar la tasa del ${t.moneda} del ${fd(t.fecha)}`} onClick={() => void quitar(t.id, `del ${t.moneda} del ${fd(t.fecha)}`)} />}</CeldaAcciones>
            </Fila>)}
          </Tabla>}
      </Lista>
    </>
  );
}
