import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { VISTAS_GASTOS, type Gasto, type VistaGastos } from '@ecovita/shared';
import { Alternar, Boton, BotonIcono, Icono, Paginacion, confirmar, toast } from '@/kit';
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
const EST = { pendiente: ['Por pagar', 'warn'], pagado: ['Pagado', 'ok'], anulado: ['Anulado', 'danger'] } as const;

export function Gastos() {
  const { puede } = useAuth(), crear = puede('puede_crear_contabilidad'), editar = puede('puede_editar_contabilidad');
  const [sp, setSp] = useSearchParams(), vista = (VISTAS_GASTOS.some(([k]) => k === sp.get('vg')) ? sp.get('vg') : 'pendientes') as VistaGastos, page = Number(sp.get('pg')) || 1;
  const [q, setQ] = useState(sp.get('qg') ?? ''), [form, setForm] = useState<Partial<Gasto> | null>(null);
  const k = api.claveGastos(vista, sp.get('qg') ?? '', page), { datos: d, recargar } = useConsulta(k, () => api.gastos(k), { mantener: true });
  const url = (c: Record<string, string | number | null>) => { const n = new URLSearchParams(sp); for (const [a, v] of Object.entries(c)) { if (!v) n.delete(a); else n.set(a, String(v)); } setSp(n, { replace: true }); };
  useEffect(() => { const t = window.setTimeout(() => { if (q !== (sp.get('qg') ?? '')) url({ qg: q, pg: null }); }, 300); return () => window.clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  const accion = async (g: Gasto, a: string) => {
    if (a !== 'restaurar' && !(await confirmar({ title: a === 'anular' ? `¿Anular el gasto ${g.numero}?` : `¿Enviar el gasto ${g.numero} a la papelera?`, text: g.estado === 'pagado' ? 'Está pagado: el dinero vuelve a la caja o al banco y el asiento se revierte.' : undefined, confirmButtonText: a === 'anular' ? 'Anular' : 'Enviar a la papelera' })).isConfirmed) return;
    try { toast('ok', (await api.accionGasto(g.id, a)).mensaje); recargar(); } catch (e) { toast('error', (e as Error).message); }
  };
  const pu = d?.pulso;
  return (
    <div className="ck-apilado">
      <section className="ck-sec ts-pulso" aria-label="Gastos de un vistazo">
        {([['hourglass', 'Por pagar', pu?.porPagar], ['triangle-alert', 'Vencido', pu?.vencido], ['circle-check', 'Pagado este mes', pu?.pagadoMes]] as const).map(([ic, t, n], i) => (
          <div key={t} className={`ck-card ts-kpi${i === 1 && n ? ' is-neg' : ''}`}><span><Icono n={ic} /></span><small>{t}</small><b>{n === undefined ? '—' : api.dinero(n)}</b></div>))}
        <div className="ck-card ts-kpi"><span><Icono n="receipt" /></span><small>Gastos del mes</small><b>{pu?.gastosMes ?? '—'}</b></div>
      </section>
      <section className="ck-sec ts-gbarra">
        <div className="ck-search"><Icono n="search" /><input className="ck-input" value={q} placeholder="Buscar por proveedor, NCF, RNC o nota" aria-label="Buscar gastos" onChange={(e) => setQ(e.target.value)} /></div>
        {crear && <Boton variante="primary" icono="plus" onClick={() => setForm({})}>Registrar gasto</Boton>}
      </section>
      <Alternar etiqueta="Vistas de gastos" valor={vista} onCambiar={(v) => url({ vg: v === 'pendientes' ? null : v, pg: null })} className="ts-vistas"
        opciones={VISTAS_GASTOS.map(([v, e, i]) => ({ valor: v, etiqueta: `${e}${d ? ` · ${d.vistas[v] ?? 0}` : ''}`, icono: i }))} />
      <section className="ck-card ck-lista" aria-busy={!d}>
        {!d ? <div className="eco-esqueleto"><i /><i /></div> : !d.items.length ? <div className="ck-empty"><div className="ck-empty__ico"><Icono n="receipt" /></div><div className="ck-empty__t">Nada en esta vista</div></div>
          : <div className="ck-filas-cont"><div className="ck-filas is-sinchk ts-gfilas" role="table" aria-label="Gastos">
            <div className="ck-fila is-cab" role="row"><span>Gasto</span><span>Proveedor</span><span>Fecha</span><span>Total</span><span>Estado</span><span className="ck-fila__acts">Acciones</span></div>
            {d.items.map((g) => { const [et, tono] = EST[g.estado]; return <div key={g.id} className="ck-fila" role="row">
              <div className="ck-fila__t"><b>{g.numero}</b><small>{[g.concepto, g.ncf].filter(Boolean).join(' · ') || '—'}</small></div>
              <div className="ck-fila__t"><span className="ck-fila__lbl">Proveedor</span><b>{g.proveedor || '—'}</b>{g.rnc && <small>{g.rnc}</small>}</div>
              <div className="ck-fila__t"><span className="ck-fila__lbl">Fecha</span><b>{fd(g.fecha)}</b>{g.vence && g.estado === 'pendiente' && <small className={g.vencido ? 'vt-mal' : ''}>Vence {fd(g.vence)}</small>}</div>
              <div className="ck-fila__t"><span className="ck-fila__lbl">Total</span><b className="vt-num">{api.dinero(g.total)}</b>{g.itbis > 0 && <small>ITBIS {api.dinero(g.itbis)}</small>}</div>
              <div className="ck-fila__t"><span className="ck-fila__lbl">Estado</span><span className={`ck-tag ck-tag--${tono}`}>{et}</span>{g.estado === 'pagado' && <small>{g.origen_nombre}{g.asiento ? ` · ${g.asiento}` : ''}</small>}</div>
              <div className="ck-fila__acts">{vista === 'papelera' ? editar && <Boton variante="ghost" tamano="sm" icono="undo-2" onClick={() => void accion(g, 'restaurar')}>Restaurar</Boton> : <>
                {g.foto && <BotonIcono icono="image" etiqueta="Ver comprobante" onClick={() => void verComprobante(g.id).catch((e: Error) => toast('warn', e.message))} />}
                {editar && <BotonIcono icono="pencil" etiqueta="Editar o pagar" onClick={() => setForm(g)} />}
                {editar && g.estado !== 'anulado' && <BotonIcono icono="ban" etiqueta="Anular" onClick={() => void accion(g, 'anular')} />}
                {editar && <BotonIcono icono="trash-2" tono="danger" etiqueta="Enviar a la papelera" onClick={() => void accion(g, 'eliminar')} />}</>}</div>
            </div>; })}
          </div></div>}
        {d && d.total > 25 && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={(d.page - 1) * 25 + 1} hasta={(d.page - 1) * 25 + d.items.length} onIr={(p) => url({ pg: p > 1 ? p : null })} />}
      </section>
      {form && <ModalGasto inicial={form} onCerrar={(ok) => { setForm(null); if (ok) recargar(); }} />}
    </div>
  );
}
