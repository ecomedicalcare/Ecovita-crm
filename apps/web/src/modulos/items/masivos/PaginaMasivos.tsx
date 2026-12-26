import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FILTROS_ITEM0, type FiltrosItem, type ItemCat } from '@ecovita/shared';
import { AccionesCabecera, BarraFija, BarraHerramientas, Boton, CabeceraPagina, Campo, Cargando, Celda, Codigo, Fila, Lista, Pagina, Paginacion, Seleccion, Tabla, confirmar, nf, toast } from '@/kit';
import { Vacio } from '@/components/ecognia/Vacio';
import { cn } from '@/lib/utils';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_OPC, claveLista, enviar, lista, opciones } from '../api';
import { FiltrosItems } from '../Filtros';
import { err } from '../util';
import { AplicarPagina, type AccionMasiva } from './Aplicar';
import { ModalImportar } from './ModalImportar';
import { exportarExcel } from './excel';
import '@/estilos/modulos-propios.css';

/**
 * Cambios masivos: tabla editable de nombre, categoría, subcategoría, unidad, precio y estatus; lo cambiado
 * se resalta y se guarda junto con la barra fija; «Aplicar a las filas de esta página»; Excel para editar fuera y volver a subir.
 */
type Ed = Pick<ItemCat, 'nombre' | 'categoria_id' | 'subcategoria_id' | 'unidad_id' | 'estatus'> & { precio: string };
const COLS = '6.5rem minmax(13rem, 2.2fr) minmax(9rem, 1.1fr) minmax(9rem, 1.1fr) minmax(8rem, 1fr) 7.5rem 7.5rem';
/** Lo cambiado se marca en ámbar hasta guardarlo; la fila con cambios lleva la franja ámbar a la izquierda. */
const CAMBIO = 'rounded-md ring-2 ring-aviso/50';
const NADA = { valor: '', etiqueta: '—' };
const base = (it: ItemCat): Ed => ({ nombre: it.nombre, categoria_id: it.categoria_id, subcategoria_id: it.subcategoria_id, unidad_id: it.unidad_id, precio: String(it.precio), estatus: it.estatus });

export default function PaginaMasivos() {
  const nav = useNavigate(), [sp, setSp] = useSearchParams(), n = (k: string) => Number(sp.get(k)) || 0;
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
  const excel = () => void exportarExcel(f).then((x) => toast('ok', `Excel con ${x} ítem(s).`)).catch((x) => toast('error', err(x)));
  return (
    <Pagina>
      <CabeceraPagina icono="repeat" titulo="Cambios masivos" sub="Edita varios ítems a la vez en la tabla o por Excel: nombre, clasificación, unidad, precio y estatus."
        acciones={<AccionesCabecera celular={[{ ico: 'arrow-left', txt: 'Volver al catálogo', href: '/item' }, { ico: 'file-spreadsheet', txt: 'Exportar a Excel', fn: excel }]}>
          <Boton variante="ghost" icono="arrow-left" onClick={() => nav('/item')}>Volver al catálogo</Boton>
          <Boton variante="ghost" icono="file-spreadsheet" onClick={excel}>Exportar a Excel</Boton>
          {puede && <Boton variante="soft" icono="file-up" data-principal="" onClick={() => setImp(true)}>Importar cambios</Boton>}</AccionesCabecera>} />
      <FiltrosItems f={f} op={op} q={q} setQ={setQ} poner={poner} quitar={() => { setQ(''); setSp(new URLSearchParams(), { replace: true }); }} />
      {op && puede && d && d.items.length > 0 && <AplicarPagina op={op} n={d.items.length} aplicar={aplicar} />}
      <Lista etiqueta="Ítems para editar">
        <BarraHerramientas><span className="text-sm">{d ? <><b>{nf(d.total)}</b> ítem(s) · 48 por página</> : 'Cargando…'}</span></BarraHerramientas>
        {!d || !op ? <Cargando n={3} clase="p-4" /> : !d.items.length ? <Vacio caso="sinResultados" titulo="Ningún ítem coincide" detalle="Cambia la búsqueda o quita algún filtro." onLimpiar={() => { setQ(''); setSp(new URLSearchParams(), { replace: true }); }} /> : (
          <Tabla etiqueta="Cambios masivos" cols={COLS} acciones={false} cabeceras={['Código', 'Nombre', 'Categoría', 'Subcategoría', 'Unidad', { texto: 'Precio RD$', num: true }, 'Estatus']}
            paginacion={<Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde_n} hasta={d.hasta_n} onIr={(x) => void ir(x)} />}>
            {d.items.map((it) => { const v = valor(it), b = base(it), cam = (kk: keyof Ed) => String(v[kk] ?? '') !== String(b[kk] ?? '') && CAMBIO;
              const subs = op.subcategorias.filter((x) => x.categoria_id === v.categoria_id), id = (x: number | null) => (x ? String(x) : '');
              return (
                <Fila key={it.id} clase={cn(ed[it.id] && 'shadow-sucia')}>
                  <Celda etiqueta="Código"><Codigo>{it.codigo}</Codigo></Celda>
                  <Celda etiqueta="Nombre"><Campo className={cn('w-full', cam('nombre'))} value={v.nombre} disabled={!puede} maxLength={100} onChange={(e) => cambiar(it, { nombre: e.target.value })} aria-label={`Nombre de ${it.codigo}`} /></Celda>
                  <Celda etiqueta="Categoría"><Seleccion className={cn('w-full', cam('categoria_id'))} aria-label={`Categoría de ${it.codigo}`} deshabilitada={!puede} valor={id(v.categoria_id)}
                    onCambiar={(x) => cambiar(it, { categoria_id: Number(x) || null, subcategoria_id: null })} opciones={[NADA, ...op.categorias.map((c) => ({ valor: String(c.id), etiqueta: c.nombre }))]} /></Celda>
                  <Celda etiqueta="Subcategoría"><Seleccion className={cn('w-full', cam('subcategoria_id'))} aria-label={`Subcategoría de ${it.codigo}`} deshabilitada={!puede || !subs.length} valor={id(v.subcategoria_id)}
                    onCambiar={(x) => cambiar(it, { subcategoria_id: Number(x) || null })} opciones={[NADA, ...subs.map((x) => ({ valor: String(x.id), etiqueta: x.nombre }))]} /></Celda>
                  <Celda etiqueta="Unidad"><Seleccion className={cn('w-full', cam('unidad_id'))} aria-label={`Unidad de ${it.codigo}`} deshabilitada={!puede} valor={id(v.unidad_id)}
                    onCambiar={(x) => cambiar(it, { unidad_id: Number(x) || null })} opciones={[NADA, ...op.unidades.map((u) => ({ valor: String(u.id), etiqueta: u.nombre }))]} /></Celda>
                  <Celda etiqueta="Precio RD$" num><Campo className={cn('w-full', cam('precio'))} claseEntrada="text-right tabular-nums" type="number" inputMode="decimal" min={0} step="0.01" value={v.precio} disabled={!puede} onChange={(e) => cambiar(it, { precio: e.target.value })} aria-label={`Precio de ${it.codigo}`} /></Celda>
                  <Celda etiqueta="Estatus"><Seleccion className={cn('w-full', cam('estatus'))} aria-label={`Estatus de ${it.codigo}`} deshabilitada={!puede} valor={v.estatus}
                    onCambiar={(x) => cambiar(it, { estatus: x as Ed['estatus'] })} opciones={[{ valor: 'activo', etiqueta: 'Activo' }, { valor: 'inactivo', etiqueta: 'Inactivo' }]} /></Celda>
                </Fila>); })}
          </Tabla>)}
      </Lista>
      {puede && sucios > 0 && <BarraFija etiqueta="Guardar cambios" clase="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-2 text-sm font-bold text-muted-foreground"><span className="size-2.5 rounded-full bg-aviso" aria-hidden="true" /> {sucios} ítem(s) con cambios sin guardar</span>
        <span className="ml-auto flex gap-2"><Boton variante="ghost" onClick={() => setEd({})}>Descartar</Boton>
          <Boton variante="primary" icono="save" ocupado={ocupado} onClick={() => void guardar()}>Guardar cambios</Boton></span></BarraFija>}
      <ModalImportar abierto={imp} onCerrar={() => setImp(false)} />
    </Pagina>
  );
}
