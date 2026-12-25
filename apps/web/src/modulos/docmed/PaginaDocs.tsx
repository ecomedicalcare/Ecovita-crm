import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { DocFila, PacienteDocsFila, PaginaDocs as Pag } from '@ecovita/shared';
import { AccionesCabecera, Alternar, Boton, BotonIcono, Icono, Paginacion, PestanasGoo, abrirMenu, confirmar, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { aPapelera } from './acciones';
import { Expediente } from './Expediente';
import { TablaDocs, TablaPacientes } from './Lista';
import { Papelera } from './Papelera';
import { Pulso } from './Pulso';
import { ModalEmitir, type PedidoEmitir } from './emitir/ModalEmitir';
import { HostDocs } from './envio/Host';
import { abrirZip } from './envio/util';
import { useEnlacesDocs } from './enlaces';
import './docmed.css';

/**
 * Recetas y Órdenes (indicaciones.php partido en dos pantallas, según el plan de Documentos médicos). Misma
 * estructura que el CRM: pulso en vivo, vista por documentos o por pacientes, filtros (búsqueda con «/», tipo, médico,
 * vigencia, fechas), selección con acciones masivas, expediente del paciente y el modal de emisión.
 */
const PESTANA_A_TIPO: Record<string, string> = { estudios: 'imagen', laboratorio: 'laboratorio', referimientos: 'interconsulta' };
const TIPO_A_PESTANA = Object.fromEntries(Object.entries(PESTANA_A_TIPO).map(([a, b]) => [b, a]));

function Pagina({ ambito }: { ambito: api.Ambito }) {
  const [sp, setSp] = useSearchParams();
  const { datos: op } = useConsulta(api.CLAVE_OPC, api.opciones, { mantener: true });
  const [vista, setVista] = useState<'documentos' | 'pacientes'>('documentos');
  const [f, setF] = useState<api.FiltrosDocs>(() => ({ ...api.FILTROS0, tipo: PESTANA_A_TIPO[sp.get('pestana') ?? ''] ?? (sp.get('pestana') ?? ''), q: sp.get('q') ?? '' }));
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState<number[]>([]);
  const [pid, setPid] = useState<number | null>(sp.get('nueva') ? null : Number(sp.get('pid')) || null);
  const [pedido, setPedido] = useState<PedidoEmitir | null>(null);
  const [papAb, setPapAb] = useState(false);
  const [q, setQ] = useState(f.q);
  const kr = api.claveResumen(ambito);
  const { datos: r } = useConsulta(kr, () => api.resumen(kr), { mantener: true, cadaMs: 30_000 });
  // Una consulta por vista: al cambiar a «Pacientes» no se pintan las filas de documentos como pacientes (dejaba la app en blanco)
  const kd = api.claveLista('documentos', ambito, f, page), kp = api.claveLista('pacientes', ambito, f, page);
  const cDocs = useConsulta(kd, () => api.listaDocs(kd), { mantener: true, cadaMs: 30_000, activa: vista === 'documentos' });
  const cPacs = useConsulta(kp, () => api.listaPacientes(kp), { mantener: true, cadaMs: 30_000, activa: vista === 'pacientes' });
  const lista = vista === 'documentos' ? cDocs : cPacs;
  const tipos = (op?.tipos ?? []).filter((t) => t.ambito === ambito);
  const poner = (c: Partial<api.FiltrosDocs>) => { setF((x) => ({ ...x, ...c })); setPage(1); setSel([]); };

  useEffect(() => { const t = window.setTimeout(() => { if (q.trim() !== f.q) poner({ q: q.trim() }); }, 300); return () => window.clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // «/» enfoca la búsqueda (como el CRM)
    const k = (e: KeyboardEvent) => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement as HTMLElement)?.tagName ?? '')) { e.preventDefault(); document.getElementById('dmBuscar')?.focus(); } };
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  }, []);
  useEnlacesDocs(ambito, op, setPedido, setPid, PESTANA_A_TIPO[sp.get('pestana') ?? ''] ?? (sp.get('pestana') || undefined));
  const zipFiltro = async () => {
    try {
      const r = await api.idsFiltro(ambito, f);
      if (!r.ids.length) return toast('info', 'No hay documentos (sin anular) con estos filtros.');
      if (r.total > 200 && !(await confirmar({ title: `Hay ${r.total} documentos`, text: 'Se descargarán los 200 más recientes (límite por descarga). Afina los filtros para el resto.', confirmButtonText: 'Descargar 200' })).isConfirmed) return;
      abrirZip(r.ids);
    } catch (e) { toast('error', e instanceof Error ? e.message : 'No se pudo preparar el ZIP.'); }
  };
  const cambiarTipo = (t: string) => { poner({ tipo: t }); if (ambito === 'ordenes') { if (t) sp.set('pestana', TIPO_A_PESTANA[t] ?? t); else sp.delete('pestana'); setSp(sp, { replace: true }); } };

  if (!op) return <div className="ck-page"><div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div></div>;
  const ord = ambito === 'ordenes';
  const d = lista.datos;
  const n = [f.medico, f.vig, f.desde, f.hasta].filter(Boolean).length;
  return (
    <div className="ck-page ck-apilado dm-page" style={{ ['--ck-acc' as string]: ord ? '#4f46e5' : '#e11d48' }}>
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n={ord ? 'flask-conical' : 'pill'} /></span> {ord ? 'Órdenes y referimientos' : 'Recetas'}</h1>
          <p className="ck-sub">{ord ? 'Estudios de imagen, laboratorio y referimientos. Cada uno sale en su propio PDF con QR de validación.' : 'Recetas, reposo, dieta e indicaciones generales. Cada una sale en su propio PDF con QR de validación.'}</p></div>
        {op.perm.crear && <AccionesCabecera celular={[!ord && { ico: 'pill', txt: 'Nueva receta', fn: () => setPedido({ modo: 'receta' }) }]}>
          {!ord && <Boton variante="soft" tamano="lg" icono="pill" onClick={() => setPedido({ modo: 'receta' })}>Nueva receta <span className="dm-btn-sym">Tx</span></Boton>}
          <Boton variante="primary" tamano="lg" icono="clipboard-plus" onClick={() => setPedido({ modo: 'indicacion', tipo: f.tipo || undefined })}>{ord ? 'Nueva orden' : 'Nueva indicación'}</Boton>
        </AccionesCabecera>}
      </header>
      <PestanasGoo className="dm-tipos" etiqueta="Filtrar por tipo" activa={f.tipo || 'todos'} onCambiar={(v) => cambiarTipo(v === 'todos' ? '' : v)}
        pestanas={[{ valor: 'todos', etiqueta: 'Todos', icono: 'layers', contador: r?.total || undefined },
          ...tipos.map((t) => ({ valor: t.clave, etiqueta: t.label, icono: t.ico, color: t.color, contador: r?.mes_por_tipo[t.clave] || undefined }))]} />
      <Pulso r={r} tipos={tipos} />
      <section className="dm-barra">
        <div className="ck-search"><Icono n="search" /><input id="dmBuscar" type="search" className="ck-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Paciente, cédula o número de documento…" aria-label="Buscar" /><span className="ck-kbd">/</span></div>
        <select className="ck-select" value={f.medico || ''} onChange={(e) => poner({ medico: Number(e.target.value) || 0 })} aria-label="Médico"><option value="">Todos los médicos</option>{op.medicos.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select>
        <select className="ck-select" value={f.vig} onChange={(e) => poner({ vig: e.target.value })} aria-label="Vigencia"><option value="">Cualquier vigencia</option><option value="vigentes">Vigentes</option><option value="pronto">Vencen ≤ 5 días</option><option value="vencidas">Vencidas</option><option value="anuladas">Anuladas</option></select>
        <input type="date" className="ck-input dm-fecha" value={f.desde} onChange={(e) => poner({ desde: e.target.value })} aria-label="Desde" title="Desde" />
        <input type="date" className="ck-input dm-fecha" value={f.hasta} min={f.desde || undefined} onChange={(e) => poner({ hasta: e.target.value })} aria-label="Hasta" title="Hasta" />
        <BotonIcono icono="filter-x" etiqueta="Quitar filtros" disabled={!n && !f.q} onClick={() => { setQ(''); poner({ ...api.FILTROS0, tipo: f.tipo }); }} />
      </section>
      <section className="dm-lista ck-card">
        <div className="dm-tools">
          <Alternar etiqueta="Vista" valor={vista} onCambiar={(v) => { setVista(v as typeof vista); setPage(1); setSel([]); }} opciones={[{ valor: 'documentos', etiqueta: 'Documentos' }, { valor: 'pacientes', etiqueta: 'Pacientes' }]} />
          {sel.length > 0 && vista === 'documentos' && (
            <div className="dm-bulk"><b>{sel.length}</b> seleccionado{sel.length === 1 ? '' : 's'}
              {op.perm.imprimir && <Boton variante="soft" tamano="sm" icono="printer" onClick={() => void api.abrirPdf(sel)}>Imprimir juntos</Boton>}
              {op.perm.imprimir && <Boton variante="ghost" tamano="sm" icono="package" onClick={() => abrirZip(sel)}>Descargar ZIP</Boton>}
              {op.perm.eliminar && <Boton variante="danger-ghost" tamano="sm" icono="trash-2" onClick={() => void aPapelera(sel, '').then((ok) => ok && setSel([]))}>Mover a la papelera</Boton>}
              <Boton variante="ghost" tamano="sm" icono="x" onClick={() => setSel([])}>Quitar selección</Boton></div>
          )}
          <span className="dm-tools__der">{lista.actualizando && <span className="dm-vivo" aria-label="Actualizando" />}
            <BotonIcono icono="ellipsis" etiqueta="Más" onClick={(e) => abrirMenu(e.currentTarget, [
              op.perm.imprimir && { ico: 'package', txt: 'ZIP de los documentos filtrados', fn: () => void zipFiltro() },
              { ico: 'trash-2', txt: 'Papelera', fn: () => setPapAb(true) }])} /></span>
        </div>
        {!d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div> : vista === 'documentos'
          ? <TablaDocs d={d as Pag<DocFila>} op={op} sel={sel} setSel={setSel} editar={(id) => setPedido({ editar: id })} verPac={setPid} />
          : <TablaPacientes d={d as Pag<PacienteDocsFila>} op={op} verPac={setPid} />}
        {d && d.total > 0 && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde_n} hasta={d.hasta_n} onIr={setPage} />}
      </section>
      <Expediente pid={pid} ambito={ambito} op={op} onCerrar={() => setPid(null)} emitir={setPedido} editar={(id) => setPedido({ editar: id })} />
      <ModalEmitir ambito={ambito} op={op} pedido={pedido} onCerrar={() => setPedido(null)}
        alPapelera={(x) => void aPapelera([x.id], x.numero).then((ok) => ok && setPedido(null))} />
      <HostDocs puedeEnviar={op.perm.imprimir} />
      <Papelera abierto={papAb} onCerrar={() => setPapAb(false)} ambito={ambito} op={op} />
    </div>
  );
}

export const PaginaRecetas = () => <Pagina ambito="recetas" />;
export const PaginaOrdenes = () => <Pagina ambito="ordenes" />;
