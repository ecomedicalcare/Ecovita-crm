import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { MedFila, MedFicha } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Paginacion, PestanasGoo, abrirMenu, confirmar, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { useMarco } from '@/marco/useDatosMarco';
import * as api from './api';
import { Ficha } from './Ficha';
import { ModalImportar } from './ModalImportar';
import { ModalMed, type PedidoMed } from './ModalMed';
import { Pulso } from './Pulso';
import { Tabla } from './Tabla';
import { VISTAS, colorCat } from './util';
import { excelVad } from './xlsx';
import './vademecum.css';
import './vademecum-2.css';

/**
 * Vademécum (vademecum.php): el catálogo de medicamentos que alimenta las recetas. Pulso del catálogo, vistas (todos,
 * con receta, venta libre, controlados, fichas incompletas, desactivados), búsqueda con «/», categoría, forma y orden,
 * chips de categorías, ficha técnica con uso real y «Recetar», nuevo/editar, desactivar/reactivar, importar y Excel.
 * URL como el CRM: ?q ?vista ?categoria ?forma ?orden ?ver=ID (y ?controlado=1 de la versión vieja).
 */
const guardar = (b: Blob, n: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = n; a.click(); window.setTimeout(() => URL.revokeObjectURL(a.href), 1500); };

export function PaginaVademecum() {
  const [sp, setSp] = useSearchParams();
  const [f, setF] = useState<api.FiltrosVad>(() => ({ ...api.FILTROS0, q: sp.get('q') ?? '', vista: sp.get('controlado') === '1' ? 'controlados' : VISTAS.some((v) => v.valor === sp.get('vista')) ? sp.get('vista')! : 'todos',
    categoria: sp.get('categoria') ?? '', forma: sp.get('forma') ?? '', orden: sp.get('orden') ?? 'az' }));
  const [page, setPage] = useState(Number(sp.get('p')) || 1);
  const [q, setQ] = useState(f.q);
  const [ver, setVer] = useState<number | null>(Number(sp.get('ver')) || null);
  const [med, setMed] = useState<PedidoMed | null>(null);
  const [imp, setImp] = useState(false);
  const centro = useMarco()?.clinica?.nombreCom || 'Ecomedicc';
  const { datos: perm } = useConsulta(api.CLAVE_PERM, api.permisos, { mantener: true });
  const { datos: r } = useConsulta(api.CLAVE_RES, api.resumen, { mantener: true, cadaMs: 60_000 });
  const kl = api.claveLista(f, page);
  const lista = useConsulta(kl, () => api.listar(kl), { mantener: true });
  const poner = (c: Partial<api.FiltrosVad>) => { setF((x) => ({ ...x, ...c })); setPage(1); };

  useEffect(() => { const t = window.setTimeout(() => { if (q.trim() !== f.q) poner({ q: q.trim() }); }, 300); return () => window.clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // la URL refleja los filtros (se puede compartir o volver)
    const n = new URLSearchParams();
    Object.entries(f).forEach(([k, v]) => { if (v && !(k === 'vista' && v === 'todos') && !(k === 'orden' && v === 'az')) n.set(k, v); });
    if (page > 1) n.set('p', String(page));
    if (ver) n.set('ver', String(ver));
    setSp(n, { replace: true });
  }, [f, page, ver]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement as HTMLElement)?.tagName ?? '') && !document.querySelector('.ck-modal, .ck-drawer.is-open')) { e.preventDefault(); document.getElementById('vdBuscar')?.focus(); } };
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  }, []);

  const estado = async (m: Pick<MedFila | MedFicha, 'id' | 'nombre_comercial'>, activar: boolean) => {
    if (!activar && !(await confirmar({ icon: 'warning', title: '¿Desactivar este medicamento?', html: `<b>${m.nombre_comercial.replace(/</g, '&lt;')}</b> dejará de aparecer al recetar.<br><small>Las recetas ya emitidas no cambian.</small>`,
      confirmButtonText: 'Sí, desactivar', confirmButtonColor: '#dc2626' })).isConfirmed) return;
    try { toast('ok', (await api.enviar(activar ? 'reactivar' : 'desactivar', { id: m.id })).msg); } catch (e) { toast('error', e instanceof Error ? e.message : 'No se pudo cambiar.'); }
  };
  const descargar = async (inactivos: boolean | null) => {
    try { const x = await excelVad(inactivos === null ? null : await api.exportar(inactivos), !!inactivos, centro); guardar(x.blob, x.nombre); }
    catch (e) { toast('error', e instanceof Error ? e.message : 'No se pudo generar el Excel.'); }
  };
  const c = r?.catalogo, cuenta: Record<string, number | undefined> = c ? { todos: c.activos, receta: c.receta, libre: c.libre, controlados: c.controlados, incompletos: r!.incompletos, inactivos: c.inactivos } : {};
  const filtrado = !!(f.q || f.categoria || f.forma);
  const d = lista.datos;
  return (
    <div className="ck-page vd-page" style={{ ['--ck-acc' as string]: '#059669' }}>
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="book-marked" /></span> Vademécum</h1>
          <p className="ck-sub">El catálogo de medicamentos que alimenta las recetas. Una ficha completa (con su posología sugerida) hace que recetar sea un clic.</p></div>
        <div className="ck-actions">
          {perm?.gestionar && <Boton variante="ghost" icono="file-up" onClick={() => setImp(true)}>Importar</Boton>}
          <Boton variante="ghost" icono="file-spreadsheet" onClick={(e) => abrirMenu(e.currentTarget, [
            { ico: 'file-spreadsheet', txt: 'Medicamentos activos', fn: () => void descargar(false) }, { ico: 'layers', txt: 'Todo (con desactivados)', fn: () => void descargar(true) },
            perm?.gestionar && '-', perm?.gestionar && { ico: 'download', txt: 'Plantilla de importación', fn: () => void descargar(null) }])}>Descargar Excel</Boton>
          {perm?.gestionar && <Boton variante="primary" icono="plus" onClick={() => setMed({ id: 0 })}>Nuevo medicamento</Boton>}
        </div>
      </header>
      <Pulso r={r} />
      <PestanasGoo className="vd-vistas" etiqueta="Vista del catálogo" activa={f.vista} onCambiar={(v) => poner({ vista: v })}
        pestanas={VISTAS.map((v) => ({ ...v, contador: cuenta[v.valor] || undefined, aviso: v.valor === 'incompletos' && cuenta.incompletos ? 'warn' as const : undefined }))} />
      <section className="vd-barra">
        <div className="ck-search"><Icono n="search" /><input id="vdBuscar" type="search" className="ck-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre comercial, principio activo, categoría o laboratorio…" aria-label="Buscar" autoComplete="off" /><span className="ck-kbd">/</span></div>
        <select className="ck-select" value={f.categoria} onChange={(e) => poner({ categoria: e.target.value })} aria-label="Categoría"><option value="">Todas las categorías</option>{r?.categorias.map((x) => <option key={x.c} value={x.c}>{x.c} ({x.n})</option>)}</select>
        <select className="ck-select" value={f.forma} onChange={(e) => poner({ forma: e.target.value })} aria-label="Forma farmacéutica"><option value="">Todas las formas</option>{r?.formas.map((x) => <option key={x} value={x}>{x}</option>)}</select>
        <select className="ck-select" value={f.orden} onChange={(e) => poner({ orden: e.target.value })} aria-label="Ordenar"><option value="az">Nombre A → Z</option><option value="za">Nombre Z → A</option><option value="uso">Más recetados</option><option value="recientes">Agregados recientemente</option></select>
        <BotonIcono icono="filter-x" etiqueta="Quitar filtros" disabled={!filtrado && f.orden === 'az'} onClick={() => { setQ(''); poner({ q: '', categoria: '', forma: '', orden: 'az' }); }} />
      </section>
      {!!r?.categorias.length && <div className="vd-cats" role="group" aria-label="Categorías">{r.categorias.slice(0, 14).map((x) => (
        <button key={x.c} type="button" className={`vd-chip${f.categoria === x.c ? ' is-on' : ''}`} style={{ ['--k' as string]: colorCat(x.c) }} aria-pressed={f.categoria === x.c}
          onClick={() => poner({ categoria: f.categoria === x.c ? '' : x.c })}><i />{x.c} <b>{x.n}</b></button>))}</div>}
      <section className="ck-card vd-lista">
        <div className="vd-tools"><span className="vd-nota"><Icono n="info" /> Toca un medicamento para ver su ficha técnica</span>{lista.actualizando && <span className="vd-vivo" aria-label="Actualizando" />}<span className="vd-nota"><Icono n="list-checks" /> 12 por página</span></div>
        {!d || !perm ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
          : <Tabla d={d} perm={perm} vista={f.vista} ver={setVer} editar={(id) => setMed({ id })} estado={(m, a) => void estado(m, a)} filtrado={filtrado} limpiar={() => { setQ(''); poner({ q: '', categoria: '', forma: '' }); }} />}
        {d && d.total > 0 && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde_n} hasta={d.hasta_n} onIr={setPage} />}
      </section>
      {perm && <Ficha id={ver} perm={perm} onCerrar={() => setVer(null)} editar={(id, enfocar) => setMed({ id, enfocar })} estado={(m, a) => void estado(m, a)} />}
      <ModalMed pedido={med} r={r} onCerrar={() => setMed(null)} alGuardar={(id) => setVer(id)} reactivar={(id, n) => void estado({ id, nombre_comercial: n }, true)} />
      <ModalImportar abierto={imp} onCerrar={() => setImp(false)} centro={centro} alTerminar={() => undefined} />
    </div>
  );
}
