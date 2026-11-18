import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { EvalFila } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Paginacion, PestanasGoo, abrirMenu, nf, type ItemMenu } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { eliminarSeleccion, eliminarTodo } from './acciones';
import { PanelHistoria, type PedidoHistoria } from './historia/PanelHistoria';
import { ModalNueva } from './ModalNueva';
import { Pulso } from './Pulso';
import { TablaEval } from './Tabla';
import { PESTANAS, nombre } from './util';
import './evaluaciones.css';

/**
 * Evaluación médica · lista (evaluacion_medica.php): pulso en vivo, pestañas por estado con conteo, filtros en la URL
 * (?tab= ?estado= ?empresa= ?medico= y los demás), tabla que pasa a tarjetas, selección que se mantiene al paginar y se
 * reinicia al cambiar filtros o pestaña, papelera (uno, selección o todo el filtro) y el panel con la historia del paciente.
 */
const CLAVES = ['q', 'tab', 'desde', 'hasta', 'medico', 'empresa', 'evolucion', 'consentimiento'] as const;
const TABS = PESTANAS.map((t) => t.valor) as string[];

export default function PaginaEvaluaciones() {
  const [sp, setSp] = useSearchParams();
  const tab0 = sp.get('tab') || sp.get('estado') || '';
  const f: api.FiltrosEval = { ...api.FILTROS0, ...Object.fromEntries(CLAVES.map((k) => [k, sp.get(k) ?? ''])),
    tab: TABS.includes(tab0) && tab0 !== 'todas' ? tab0 : '', medico: Number(sp.get('medico')) || 0, empresa: Number(sp.get('empresa')) || 0 };
  const page = Number(sp.get('p')) || 1;
  const [q, setQ] = useState(f.q);
  const [sel, setSel] = useState<number[]>([]);
  const [hist, setHist] = useState<PedidoHistoria | null>(null);
  const [nueva, setNueva] = useState(false);
  const { datos: op } = useConsulta(api.CLAVE_OPC, api.opciones);
  const kp = api.clavePulso(f);
  const { datos: pul } = useConsulta(kp, () => api.pulso(kp), { mantener: true, cadaMs: 60_000 });
  const kl = api.claveLista(f, page);
  const lista = useConsulta(kl, () => api.lista(kl), { mantener: true, cadaMs: 60_000 });
  const poner = (c: Partial<Record<(typeof CLAVES)[number] | 'p', string | number>>, limpiarSel = true) => {
    const n = new URLSearchParams(sp);
    n.delete('estado');
    for (const [k, v] of Object.entries({ p: '', ...c })) { if (v === '' || v === 0 || v == null || (k === 'tab' && v === 'todas')) n.delete(k); else n.set(k, String(v)); }
    setSp(n, { replace: true });
    if (limpiarSel) setSel([]);
  };
  const quitar = () => { setQ(''); poner({ q: '', desde: '', hasta: '', medico: 0, empresa: 0, evolucion: '', consentimiento: '', tab: '' }); };
  const irLista = () => document.getElementById('emLista')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  useEffect(() => { const t = window.setTimeout(() => { if (q.trim() !== f.q) poner({ q: q.trim() }); }, 320); return () => window.clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // «/» enfoca la búsqueda (una casilla marcada no lo bloquea)
    const k = (e: KeyboardEvent) => {
      const ae = document.activeElement as HTMLInputElement | null;
      const escribiendo = ae?.isContentEditable || /TEXTAREA|SELECT/.test(ae?.tagName ?? '') || (ae?.tagName === 'INPUT' && !/checkbox|radio|button|submit/.test(ae.type));
      if (e.key === '/' && !escribiendo && !document.querySelector('.swal2-container, .ck-modal')) { e.preventDefault(); document.getElementById('emBuscar')?.focus(); }
    };
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  }, []);

  if (!op) return <div className="ck-page"><div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div></div>;
  const d = lista.datos, p = op.perm;
  const hayFiltro = CLAVES.some((k) => k !== 'tab' && !!f[k]);
  const historia = (e: EvalFila) => setHist({ pid: e.paciente.id, evalId: e.id, nombre: nombre(e.paciente) });
  const masivas: ItemMenu[] = [
    { ico: 'package', txt: 'Descargar todo el filtro (ZIP)', href: api.crm.lista(f), target: '_blank' },
    p.empresas && { ico: 'mail', txt: 'Enviar a empresas (todo el filtro)', href: api.crm.lista(f), target: '_blank' },
    { ico: 'rotate-ccw', txt: 'Actualizar ahora', fn: () => { void lista.recargar(); api.refrescar(); } },
    p.eliminar && '-',
    p.eliminar && { ico: 'trash-2', txt: 'Eliminar todo el filtro…', danger: true, fn: () => void eliminarTodo(f, d?.total ?? 0).then((ok) => ok && poner({}, true)) },
  ];
  return (
    <div className="ck-page em-page" style={{ ['--ck-acc' as string]: '#2563eb', ['--ck-acc2' as string]: '#60a5fa' }}>
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="stethoscope" /></span> Evaluación médica</h1>
          <p className="ck-sub">Evaluaciones generales y de salud ocupacional: borradores, finalizadas con su vigencia, envío por correo y a empresas, y descarga en PDF o ZIP.</p></div>
        <div className="ck-actions">
          {p.crear && <Boton variante="primary" icono="plus" onClick={() => setNueva(true)}>Nueva evaluación</Boton>}
          <BotonIcono icono="ellipsis-vertical" etiqueta="Más opciones" onClick={(e) => abrirMenu(e.currentTarget, masivas)} />
        </div>
      </header>
      <section className="ck-sec">
        <div className="ck-sec__head"><span className="ck-sec__ico"><Icono n="activity" /></span><h2>Pulso de evaluaciones</h2>
          <span className="ck-live" title="Se actualiza sola cada minuto"><span className="ck-live__dot" /><span>En vivo</span></span></div>
        <Pulso d={pul} hayEmpresas={op.empresas.length > 0} irTab={(t) => { poner({ tab: t }); irLista(); }} irEmpresa={(id) => { poner({ empresa: id }); irLista(); }} />
      </section>
      <PestanasGoo className="em-tabs" etiqueta="Estado de la evaluación" activa={f.tab || 'todas'} onCambiar={(v) => poner({ tab: v })}
        pestanas={PESTANAS.map((t) => ({ ...t, contador: pul?.tabs[t.valor] ? nf(pul.tabs[t.valor]) : undefined, aviso: t.valor === 'vencida' && pul?.tabs.vencida ? 'danger' as const : undefined }))} />
      <section className="ck-sec" id="emLista">
        <div className="ck-card ck-filters em-filters" role="search">
          <div className="ck-search"><Icono n="search" /><input id="emBuscar" type="search" className="ck-input" value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Paciente, cédula o código de evaluación…" autoComplete="off" aria-label="Buscar" /><span className="ck-kbd">/</span></div>
          <div className="ck-filters__more">
            <label className="em-date"><span>Desde</span><input type="date" className="ck-input ck-date" value={f.desde} onChange={(e) => poner({ desde: e.target.value })} /></label>
            <label className="em-date"><span>Hasta</span><input type="date" className="ck-input ck-date" value={f.hasta} onChange={(e) => poner({ hasta: e.target.value })} /></label>
            <select className="ck-select" value={f.medico || ''} onChange={(e) => poner({ medico: Number(e.target.value) || 0 })} aria-label="Médico que firma">
              <option value="">Todos los médicos</option>{op.medicos.map((m) => <option key={m.id} value={m.id}>{`${m.nombre} ${m.apellido}`.trim()}</option>)}</select>
            {op.empresas.length > 0 && <select className="ck-select" value={f.empresa || ''} onChange={(e) => poner({ empresa: Number(e.target.value) || 0 })} aria-label="Empresa">
              <option value="">Todas las empresas</option>{op.empresas.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>}
            <select className="ck-select" value={f.evolucion} onChange={(e) => poner({ evolucion: e.target.value })} aria-label="Nota de evolución">
              <option value="">Nota de evolución: todas</option><option value="si">Con nota de evolución</option><option value="no">Sin nota de evolución</option></select>
            <select className="ck-select" value={f.consentimiento} onChange={(e) => poner({ consentimiento: e.target.value })} aria-label="Consentimiento informado">
              <option value="">Consentimiento: todos</option><option value="si">Con consentimiento</option><option value="no">Sin consentimiento</option></select>
            {hayFiltro && <BotonIcono icono="filter-x" etiqueta="Quitar filtros" onClick={quitar} />}
          </div>
        </div>
        <div className="ck-card ck-tablecard em-tablecard">
          <div className="ck-tools">
            <div className="ck-tools__left">
              {sel.length > 0 ? <div className="ck-bulk">
                <span className="ck-bulk__count">{nf(sel.length)} seleccionada(s)</span>
                <Boton variante="soft" tamano="sm" icono="download" onClick={() => api.abrir(sel.length === 1 ? api.crm.pdf(sel[0]!, true) : api.crm.lista(f))}>{sel.length > 1 ? `${nf(sel.length)} PDF (ZIP)` : 'PDF'}</Boton>
                {p.empresas && <Boton variante="ghost" tamano="sm" icono="building-2" onClick={() => api.abrir(api.crm.lista(f))}>Enviar a empresas</Boton>}
                {p.eliminar && <Boton variante="danger-ghost" tamano="sm" icono="trash-2" onClick={() => void eliminarSeleccion(sel).then((ok) => ok && setSel([]))}>Eliminar</Boton>}
                <Boton variante="ghost" tamano="sm" onClick={() => setSel([])}>Quitar selección</Boton>
              </div> : <span className="ck-count em-hint">Marca evaluaciones para descargarlas o eliminarlas juntas</span>}
            </div>
            <div className="ck-tools__right">
              {lista.actualizando && <span className="em-vivo" aria-label="Actualizando" />}
              <span className="ck-count"><b>{nf(d?.total ?? 0)}</b> evaluación(es)</span>
              <Boton variante="ghost" tamano="sm" icono="package" onClick={() => api.abrir(api.crm.lista(f))}>Descargar todo</Boton>
            </div>
          </div>
          {!d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
            : <TablaEval d={d} op={op} sel={sel} setSel={setSel} filtrado={hayFiltro || !!f.tab} limpiar={quitar} nueva={() => setNueva(true)} historia={historia}
              borrado={(id) => setSel((s) => s.filter((x) => x !== id))} />}
          {d && d.total > 0 && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde_n} hasta={d.hasta_n} onIr={(n) => { poner({ p: n > 1 ? n : '' }, false); irLista(); }} />}
        </div>
      </section>
      <PanelHistoria pedido={hist} op={op} onCerrar={() => setHist(null)} />
      <ModalNueva abierto={nueva} onCerrar={() => setNueva(false)} />
    </div>
  );
}
