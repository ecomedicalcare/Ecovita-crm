import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FILTROS_ITEM0, type FiltrosItem, type ItemCat } from '@ecovita/shared';
import { AccionesCabecera, Boton, confirmar, Icono, nf, Paginacion, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_OPC, claveLista, enviar, lista, opciones } from '../api';
import { FiltrosItems } from '../Filtros';
import { err } from '../util';
import { AplicarPagina, type AccionMasiva } from './Aplicar';
import { ModalImportar } from './ModalImportar';
import { exportarExcel } from './excel';
import '../items.css';
import '../clasif/clasif.css';
import './masivos.css';

/**
 * Cambios masivos: tabla editable de nombre, categoría, subcategoría, unidad, precio y estatus; lo cambiado
 * se resalta y se guarda junto con la barra fija; «Aplicar a las filas de esta página»; Excel para editar fuera y volver a subir.
 */
type Ed = Pick<ItemCat, 'nombre' | 'categoria_id' | 'subcategoria_id' | 'unidad_id' | 'estatus'> & { precio: string };
const base = (it: ItemCat): Ed => ({ nombre: it.nombre, categoria_id: it.categoria_id, subcategoria_id: it.subcategoria_id, unidad_id: it.unidad_id, precio: String(it.precio), estatus: it.estatus });

export default function PaginaMasivos() {
  const [sp, setSp] = useSearchParams(), n = (k: string) => Number(sp.get(k)) || 0;
  const f: FiltrosItem = { ...FILTROS_ITEM0, q: sp.get('q') ?? '', categoria: n('categoria'), subcategoria: n('subcategoria'), unidad: n('unidad'),
    estado: (['activo', 'inactivo'].includes(sp.get('estado') ?? '') ? sp.get('estado') : '') as FiltrosItem['estado'], per: 48 };
  const page = n('p') || 1, [q, setQ] = useState(f.q), [ed, setEd] = useState<Record<number, Ed>>({}), [imp, setImp] = useState(false), [ocupado, setOcupado] = useState(false);
  const { datos: op } = useConsulta(CLAVE_OPC, opciones, { mantener: true });
  const k = claveLista(f, page), { datos: d } = useConsulta(k, () => lista(k), { mantener: true });
  const sucios = Object.keys(ed).length, puede = !!op?.perm.editar;
  const poner = (c: Partial<FiltrosItem>) => setSp((s) => { const x = new URLSearchParams(s);
    for (const [kk, v] of Object.entries(c)) { if (!v) x.delete(kk); else x.set(kk, String(v)); } x.delete('p'); return x; }, { replace: true });
  useEffect(() => { const t = window.setTimeout(() => { if (q.trim() !== f.q) poner({ q: q.trim() }); }, 300); return () => window.clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!sucios) return; const av = (e: BeforeUnloadEvent) => e.preventDefault(); window.addEventListener('beforeunload', av); return () => window.removeEventListener('beforeunload', av); }, [sucios]);
  const valor = (it: ItemCat): Ed => ed[it.id] ?? base(it);
  const cambiar = (it: ItemCat, c: Partial<Ed>) => setEd((m) => {
    const nv = { ...valor(it), ...c }, b = base(it), igual = (Object.keys(b) as (keyof Ed)[]).every((kk) => String(nv[kk] ?? '') === String(b[kk] ?? ''));
    const x = { ...m }; if (igual) delete x[it.id]; else x[it.id] = nv; return x; });
  const aplicar = (a: AccionMasiva) => (d?.items ?? []).forEach((it) => {
    const v = valor(it);
    if (a.campo === 'precio') { const p0 = Number(v.precio) || 0, x = Number(a.valor) || 0;
      cambiar(it, { precio: String(Math.max(0, Math.round((a.modo === 'fijar' ? x : p0 * (1 + (a.modo === 'subir' ? x : -x) / 100)) * 100) / 100)) }); }
    else if (a.campo === 'categoria_id') cambiar(it, { categoria_id: Number(a.valor), subcategoria_id: v.categoria_id === Number(a.valor) ? v.subcategoria_id : null });
    else if (a.campo === 'unidad_id') cambiar(it, { unidad_id: Number(a.valor) });
    else cambiar(it, { estatus: a.valor as Ed['estatus'] });
  });
  const guardar = async () => {
    setOcupado(true);
    try {
      const r = await enviar<{ actualizados: number; errores: number; detalle_errores: string[]; msg: string }>('guardar_masivo',
        { cambios: Object.entries(ed).map(([id, v]) => ({ id: Number(id), ...v })) });
      toast(r.errores ? 'warn' : 'ok', r.errores ? `${r.msg} ${r.detalle_errores.slice(0, 3).join(' · ')}` : r.msg, { ms: r.errores ? 9000 : 4200 });
      if (!r.errores) setEd({});
    } catch (x) { toast('error', err(x)); } finally { setOcupado(false); }
  };
  const ir = async (x: number) => { if (sucios && !(await confirmar({ title: '¿Cambiar de página?', text: 'Los cambios sin guardar de esta página se perderán.', icon: 'warning', confirmButtonText: 'Cambiar de página' })).isConfirmed) return;
    setEd({}); setSp((s) => { const y = new URLSearchParams(s); if (x > 1) y.set('p', String(x)); else y.delete('p'); return y; }, { replace: true }); };
  return (
    <div className="ck-page ck-apilado it-page">
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="repeat" /></span> Cambios masivos</h1>
          <p className="ck-sub">Edita varios ítems a la vez en la tabla o por Excel: nombre, clasificación, unidad, precio y estatus.</p></div>
        <AccionesCabecera celular={[{ ico: 'arrow-left', txt: 'Volver al catálogo', href: '/item' },
          { ico: 'file-spreadsheet', txt: 'Exportar a Excel', fn: () => void exportarExcel(f).then((x) => toast('ok', `Excel con ${x} ítem(s).`)).catch((x) => toast('error', err(x))) }]}><Link to="/item" className="ck-btn ck-btn--ghost"><Icono n="arrow-left" /> Volver al catálogo</Link>
          <Boton variante="ghost" icono="file-spreadsheet" onClick={() => void exportarExcel(f).then((x) => toast('ok', `Excel con ${x} ítem(s).`)).catch((x) => toast('error', err(x)))}>Exportar a Excel</Boton>
          {puede && <Boton variante="soft" icono="file-up" data-principal="" onClick={() => setImp(true)}>Importar cambios</Boton>}</AccionesCabecera>
      </header>
      <FiltrosItems f={f} op={op} q={q} setQ={setQ} poner={poner} quitar={() => { setQ(''); setSp(new URLSearchParams(), { replace: true }); }} />
      {op && puede && d && d.items.length > 0 && <AplicarPagina op={op} n={d.items.length} aplicar={aplicar} />}
      <div className="ck-card ck-lista">
        <div className="ck-lista__tools"><span className="ck-count">{d ? <><b>{nf(d.total)}</b> ítem(s) · 48 por página</> : 'Cargando…'}</span></div>
        {!d || !op ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div> : !d.items.length ? <div className="ck-empty"><div className="ck-empty__t">Ningún ítem coincide</div></div> : (
          <div className="ck-filas-cont"><div className="ck-filas it-ma" role="table" aria-label="Cambios masivos">
            <div className="ck-fila is-cab" role="row"><span>Código</span><span>Nombre</span><span>Categoría</span><span>Subcategoría</span><span>Item Unidad</span><span>Precio RD$</span><span>Estatus</span></div>
            {d.items.map((it) => { const v = valor(it), b = base(it), cam = (kk: keyof Ed) => (String(v[kk] ?? '') !== String(b[kk] ?? '') ? ' is-cambio' : '');
              const subs = op.subcategorias.filter((s) => s.categoria_id === v.categoria_id);
              return (
                <div key={it.id} role="row" className={`ck-fila${ed[it.id] ? ' is-sucia' : ''}`}>
                  <span className="ck-code">{it.codigo}</span>
                  <input className={`ck-input${cam('nombre')}`} value={v.nombre} disabled={!puede} maxLength={100} onChange={(e) => cambiar(it, { nombre: e.target.value })} aria-label={`Nombre de ${it.codigo}`} />
                  <select className={`ck-select${cam('categoria_id')}`} value={v.categoria_id ?? ''} disabled={!puede} onChange={(e) => cambiar(it, { categoria_id: Number(e.target.value) || null, subcategoria_id: null })} aria-label="Categoría">
                    <option value="">—</option>{op.categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>
                  <select className={`ck-select${cam('subcategoria_id')}`} value={v.subcategoria_id ?? ''} disabled={!puede || !subs.length} onChange={(e) => cambiar(it, { subcategoria_id: Number(e.target.value) || null })} aria-label="Subcategoría">
                    <option value="">—</option>{subs.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select>
                  <select className={`ck-select${cam('unidad_id')}`} value={v.unidad_id ?? ''} disabled={!puede} onChange={(e) => cambiar(it, { unidad_id: Number(e.target.value) || null })} aria-label="Unidad">
                    <option value="">—</option>{op.unidades.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}</select>
                  <input className={`ck-input it-ma__num${cam('precio')}`} type="number" min={0} step="0.01" value={v.precio} disabled={!puede} onChange={(e) => cambiar(it, { precio: e.target.value })} aria-label="Precio" />
                  <select className={`ck-select${cam('estatus')}`} value={v.estatus} disabled={!puede} onChange={(e) => cambiar(it, { estatus: e.target.value as Ed['estatus'] })} aria-label="Estatus">
                    <option value="activo">Activo</option><option value="inactivo">Inactivo</option></select>
                </div>); })}
          </div></div>)}
        {d && d.total > 0 && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde_n} hasta={d.hasta_n} onIr={(x) => void ir(x)} />}
      </div>
      {puede && sucios > 0 && <div className="ck-barra-fija it-ma__barra" role="region" aria-label="Guardar cambios">
        <span className="it-ma__info"><span className="it-ma__dot" /> {sucios} ítem(s) con cambios sin guardar</span>
        <span className="it-ma__acts"><Boton variante="ghost" onClick={() => setEd({})}>Descartar</Boton>
          <Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar cambios</Boton></span></div>}
      <ModalImportar abierto={imp} onCerrar={() => setImp(false)} />
    </div>
  );
}
