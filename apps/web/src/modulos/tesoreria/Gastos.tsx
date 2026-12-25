import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { VISTAS_GASTOS, type Gasto, type VistaGastos } from '@ecovita/shared';
import { Alternar, BarraLista, Boton, BotonIcono, Buscador, Cargando, Celda, CeldaAcciones, CeldaTitulo, Fila, Lista, Paginacion, Tabla, TarjetasCifra, confirmar, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { MAL, SUB, tono } from './clases';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { ModalGasto } from './ModalGasto';
import { verComprobante } from '../gastoexpress/api';

/**
 * Tesorería › Gastos (fin-7b) = Gastos de la Contabilidad del CRM: pulso (por pagar, vencido, pagado del mes), vistas,
 * buscador por proveedor, NCF o RNC, la lista y registrar / editar / anular / papelera / restaurar. URL: ?vg ?qg ?pg.
 */
const fd = (f: string) => new Date(`${f}T12:00`).toLocaleDateString('es-DO', { day: '2-digit', month: 'short', year: 'numeric' });
const COLS = 'minmax(10rem, 1.2fr) minmax(12rem, 1.5fr) 9rem 9rem 10rem 8rem';
const EST = { pendiente: ['Por pagar', 'warn'], pagado: ['Pagado', 'ok'], anulado: ['Anulado', 'danger'] } as const;

export function Gastos() {
  const { puede } = useAuth(), crear = puede('puede_crear_contabilidad'), editar = puede('puede_editar_contabilidad');
  const [sp, setSp] = useSearchParams(), vista = (VISTAS_GASTOS.some(([k]) => k === sp.get('vg')) ? sp.get('vg') : 'pendientes') as VistaGastos, page = Number(sp.get('pg')) || 1;
  const [q, setQ] = useState(sp.get('qg') ?? ''), [form, setForm] = useState<Partial<Gasto> | null>(null);
  const k = api.claveGastos(vista, sp.get('qg') ?? '', page), { datos: d, error, recargar } = useConsulta(k, () => api.gastos(k), { mantener: true });
  const url = (c: Record<string, string | number | null>) => { const n = new URLSearchParams(sp); for (const [a, v] of Object.entries(c)) { if (!v) n.delete(a); else n.set(a, String(v)); } setSp(n, { replace: true }); };
  useEffect(() => { const t = window.setTimeout(() => { if (q !== (sp.get('qg') ?? '')) url({ qg: q, pg: null }); }, 300); return () => window.clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  const accion = async (g: Gasto, a: string) => {
    if (a !== 'restaurar' && !(await confirmar({ title: a === 'anular' ? `¿Anular el gasto ${g.numero}?` : `¿Enviar el gasto ${g.numero} a la papelera?`, text: g.estado === 'pagado' ? 'Está pagado: el dinero vuelve a la caja o al banco y el asiento se revierte.' : undefined, confirmButtonText: a === 'anular' ? 'Anular' : 'Enviar a la papelera' })).isConfirmed) return;
    try { toast('ok', (await api.accionGasto(g.id, a)).mensaje); recargar(); } catch (e) { toast('error', (e as Error).message); }
  };
  const pu = d?.pulso, dn = (n?: number) => (n === undefined ? '—' : api.dinero(n)), buscando = Boolean(sp.get('qg'));
  return (
    <>
      <TarjetasCifra etiqueta="Gastos de un vistazo" cifras={[
        { icono: 'hourglass', etiqueta: 'Por pagar', valor: dn(pu?.porPagar) }, { icono: 'triangle-alert', etiqueta: 'Vencido', valor: dn(pu?.vencido), alerta: Boolean(pu?.vencido) },
        { icono: 'circle-check', etiqueta: 'Pagado este mes', valor: dn(pu?.pagadoMes) }, { icono: 'receipt', etiqueta: 'Gastos del mes', valor: pu?.gastosMes ?? '—' }]} />
      <Alternar etiqueta="Vistas de gastos" valor={vista} onCambiar={(v) => url({ vg: v === 'pendientes' ? null : v, pg: null })}
        opciones={VISTAS_GASTOS.map(([v, e, i]) => ({ valor: v, etiqueta: `${e}${d ? ` · ${d.vistas[v] ?? 0}` : ''}`, icono: i }))} />
      <Lista etiqueta="Gastos">
        <BarraLista>
          <Buscador valor={q} onCambiar={setQ} placeholder="Buscar por proveedor, NCF, RNC o nota" etiqueta="Buscar gastos" />
          {crear && <Boton variante="primary" icono="plus" onClick={() => setForm({})}>Registrar gasto</Boton>}
        </BarraLista>
        {error && !d ? <Vacio caso="error" titulo="No se pudieron cargar los gastos" detalle={String(error)} onReintentar={recargar} />
          : !d ? <Cargando clase="p-4" /> : !d.items.length ? <Vacio caso={buscando ? 'sinResultados' : 'vacio'} icono={buscando ? undefined : 'receipt'} titulo={buscando ? 'Nada coincide con la búsqueda' : 'Nada en esta vista'}
            onLimpiar={buscando ? () => setQ('') : undefined} detalle={buscando ? 'Prueba con otro proveedor, NCF, RNC o nota.' : 'Registra el gasto con su comprobante, o tómale una foto en Gasto Express.'} />
          : <Tabla etiqueta="Gastos" cols={COLS} cabeceras={['Gasto', 'Proveedor', 'Fecha', { texto: 'Total', num: true }, 'Estado']}
            paginacion={d.total > 25 && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={(d.page - 1) * 25 + 1} hasta={(d.page - 1) * 25 + d.items.length} onIr={(p) => url({ pg: p > 1 ? p : null })} />}>
            {d.items.map((g) => { const [et, t] = EST[g.estado]; return <Fila key={g.id}>
              <CeldaTitulo><b>{g.numero}</b><small className={SUB}>{[g.concepto, g.ncf].filter(Boolean).join(' · ') || '—'}</small></CeldaTitulo>
              <Celda etiqueta="Proveedor"><b>{g.proveedor || '—'}</b>{g.rnc && <small className={SUB}>{g.rnc}</small>}</Celda>
              <Celda etiqueta="Fecha"><b>{fd(g.fecha)}</b>{g.vence && g.estado === 'pendiente' && <small className={g.vencido ? MAL : SUB}>Vence {fd(g.vence)}</small>}</Celda>
              <Celda etiqueta="Total" num><b>{api.dinero(g.total)}</b>{g.itbis > 0 && <small className={SUB}>ITBIS {api.dinero(g.itbis)}</small>}</Celda>
              <Celda etiqueta="Estado"><Insignia tono={tono(t)}>{et}</Insignia>{g.estado === 'pagado' && <small className={SUB}>{g.origen_nombre}{g.asiento ? ` · ${g.asiento}` : ''}</small>}</Celda>
              <CeldaAcciones>{vista === 'papelera' ? editar && <Boton variante="ghost" tamano="sm" icono="undo-2" onClick={() => void accion(g, 'restaurar')}>Restaurar</Boton> : <>
                {g.foto && <BotonIcono icono="image" etiqueta={`Ver el comprobante de ${g.numero}`} onClick={() => void verComprobante(g.id).catch((e: Error) => toast('warn', e.message))} />}
                {editar && <BotonIcono icono="pencil" etiqueta={`Editar o pagar ${g.numero}`} onClick={() => setForm(g)} />}
                {editar && g.estado !== 'anulado' && <BotonIcono icono="ban" etiqueta={`Anular ${g.numero}`} onClick={() => void accion(g, 'anular')} />}
                {editar && <BotonIcono icono="trash-2" tono="danger" etiqueta={`Enviar ${g.numero} a la papelera`} onClick={() => void accion(g, 'eliminar')} />}</>}</CeldaAcciones>
            </Fila>; })}
          </Tabla>}
      </Lista>
      {form && <ModalGasto inicial={form} onCerrar={(ok) => { setForm(null); if (ok) recargar(); }} />}
    </>
  );
}
