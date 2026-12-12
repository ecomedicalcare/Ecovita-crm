import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FILTROS_EMP0, filtrosEmpSchema, type FiltrosEmp } from '@ecovita/shared';
import { Boton, BotonIcono, FranjaResumen, Icono, Paginacion, PestanasGoo, Vacio, abrirMenu, confirmar, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { EnviosEval } from '../evaluaciones/envios/Envios';
import { aPapelera } from './acciones';
import * as api from './api';
import { FormEmpresa } from './FormEmpresa';
import { ModalPapelera } from './ModalPapelera';
import { ModalPlantillas } from './ModalPlantillas';
import { Jornadas, Pulso, cifrasEmp } from './Pulso';
import { Tarjeta } from './Tarjeta';
import { CUADRICULA } from './clases';

/**
 * Empresas · Salud ocupacional: tarjetas de cifra con su «Resumen» (plantilla de página), pestañas por estado, filtros
 * en la dirección (búsqueda con «/», sector, correo, orden), selección y «Eliminar todo» del filtro, tarjetas de
 * empresa, paginación de 12 y el formulario en modal.
 */
const ESTADOS = [['', 'Todas', 'building-2'], ['1', 'Activas', 'circle-check'], ['0', 'Inactivas', 'circle-pause']] as const;
export function PaginaEmpresas() {
  const [sp, setSp] = useSearchParams();
  const f: FiltrosEmp = filtrosEmpSchema.parse(Object.fromEntries(sp));
  const poner = (c: Partial<FiltrosEmp>) => {
    const n = { ...f, p: 1, ...c };
    const s = new URLSearchParams();
    for (const [k, v] of Object.entries(n)) if (v !== '' && v !== (FILTROS_EMP0 as Record<string, unknown>)[k]) s.set(k, String(v));
    setSp(s, { replace: true });
  };
  const [q, setQ] = useState(f.q);
  useEffect(() => { const t = window.setTimeout(() => q !== f.q && poner({ q }), 350); return () => window.clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  const buscar = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const t = (e: KeyboardEvent) => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName) && !document.querySelector('.ck-modal-ov.is-open')) (e.preventDefault(), buscar.current?.focus()); };
    document.addEventListener('keydown', t); return () => document.removeEventListener('keydown', t);
  }, []);
  const { datos: d, error, cargando } = useConsulta(api.claveLista(f), () => api.listar(f), { mantener: true });
  const [sel, setSel] = useState<number[]>([]);
  useEffect(() => setSel([]), [sp]);
  const [form, setForm] = useState<{ id: number } | null>(null);
  const [modal, setModal] = useState<'' | 'plantillas' | 'papelera'>('');
  const perm = d?.perm;
  // ?nuevo=1 (hoja «Crear», app-3): abre «Nueva empresa» cuando llegan los permisos (o falla la consulta) y se quita de la URL
  useEffect(() => {
    if ((!perm && !error) || !sp.get('nuevo')) return;
    if (perm?.crear) setForm({ id: 0 });
    const n = new URLSearchParams(sp);
    n.delete('nuevo');
    setSp(n, { replace: true });
  }, [perm, error, sp, setSp]);
  const hayFiltros = !!(f.q || f.sector || f.correo);
  const paginas = d ? Math.max(1, Math.ceil(d.total / d.porPagina)) : 1;
  const ids = d?.filas.map((x) => x.id) ?? [];
  const todasSel = ids.length > 0 && ids.every((x) => sel.includes(x));

  const eliminarTodo = async () => {
    if (!d?.total) return;
    const r = await confirmar({ title: '¿Mover TODAS las empresas del filtro a la papelera?', icon: 'warning', input: 'text', inputPlaceholder: 'Motivo (opcional)',
      html: `Se moverán las <b>${d.total}</b> empresas que coinciden con el filtro actual (todas las páginas). Sus pacientes y evaluaciones no se borran.`,
      confirmButtonText: `Mover ${d.total} a la papelera` });
    if (!r.isConfirmed) return;
    try { toast('ok', (await api.eliminar({ todo: { q: f.q, sector: f.sector, activo: f.activo, correo: f.correo }, motivo: String(r.value ?? '') })).mensaje); api.refrescar(); }
    catch (e) { toast('error', (e as Error).message); }
  };

  return (
    <div className="ck-page ck-apilado">
      <header className="ck-header">
        <div>
          <h1 className="ck-title"><span className="ck-title__ico"><Icono n="building-2" /></span> Empresas</h1>
          <p className="ck-sub">Salud ocupacional: empresas, su personal vinculado, las jornadas de evaluación y los reportes que se les envían.</p>
        </div>
        <div className="ck-actions">
          {perm?.reporte && <Link className="ck-btn ck-btn--ghost" to={api.reporteRuta()}><Icono n="chart-column" /> Reporte de salud</Link>}
          {perm?.crear && <Boton variante="primary" icono="plus" onClick={() => setForm({ id: 0 })}>Nueva empresa</Boton>}
          {(perm?.plantillas || perm?.eliminar) && <BotonIcono icono="ellipsis-vertical" etiqueta="Plantillas de correo y papelera" onClick={(e) => abrirMenu(e.currentTarget, [
            perm.plantillas && { ico: 'mail', txt: 'Plantillas de correo', fn: () => setModal('plantillas') },
            perm.eliminar && { ico: 'trash-2', txt: 'Papelera de empresas', fn: () => setModal('papelera') },
          ])} />}
        </div>
      </header>

      <FranjaResumen tarjetas titulo="Pulso de salud ocupacional" cifras={cifrasEmp(d?.pulso, poner)}
        cabecera={(cerrar) => <Jornadas d={d?.pulso} filtrar={poner} cerrar={cerrar} />}
        pestanas={<PestanasGoo etiqueta="Estado de las empresas" activa={f.activo} onCambiar={(v) => poner({ activo: v as FiltrosEmp['activo'] })}
          pestanas={ESTADOS.map(([v, l, ico]) => ({ valor: v, etiqueta: l, icono: ico,
            contador: d ? (v === '' ? d.pulso.total : v === '1' ? d.pulso.activas : d.pulso.total - d.pulso.activas) : undefined }))} />}>
        <Pulso d={d?.pulso} filtrar={poner} />
      </FranjaResumen>

      <div className="ck-card ck-filters print:hidden" role="search">
        <div className="ck-search"><Icono n="search" />
          <input ref={buscar} type="search" className="ck-input" placeholder="Nombre, nombre comercial o RNC…" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" aria-label="Buscar" />
          <span className="ck-kbd">/</span></div>
        <div className="ck-filters__more">
          <select className="ck-select min-w-0 max-xs:w-full" aria-label="Sector" value={f.sector} onChange={(e) => poner({ sector: e.target.value })}>
            <option value="">Todos los sectores</option>{(d?.sectores ?? []).map((s) => <option key={s}>{s}</option>)}</select>
          <select className="ck-select min-w-0 max-xs:w-full" aria-label="Correo" value={f.correo} onChange={(e) => poner({ correo: e.target.value as FiltrosEmp['correo'] })}>
            <option value="">Con o sin correo</option><option value="si">Con correo</option><option value="no">Sin correo</option></select>
          <select className="ck-select min-w-0 max-xs:w-full" aria-label="Ordenar" value={f.orden} onChange={(e) => poner({ orden: e.target.value as FiltrosEmp['orden'] })}>
            <option value="nombre">Nombre A → Z</option><option value="evaluaciones">Más evaluaciones</option><option value="empleados">Más empleados vinculados</option><option value="recientes">Registradas recientemente</option></select>
          {hayFiltros && <Boton icono="filter-x" onClick={() => { setQ(''); poner({ q: '', sector: '', correo: '' }); }}>Limpiar</Boton>}
        </div>
      </div>

      {error ? <Vacio error icono="circle-x" titulo="No se pudieron cargar las empresas" detalle={String(error)} />
        : d && !d.filas.length ? <Vacio icono={hayFiltros ? 'search-x' : 'building-2'} titulo={hayFiltros ? 'Sin resultados para ese filtro' : 'No hay empresas registradas aún'}
            detalle={hayFiltros ? 'Prueba con otra búsqueda o quita los filtros.' : 'Registra las empresas a las que les haces jornadas de evaluación médica.'}
            extra={!hayFiltros && perm?.crear ? <Boton variante="primary" tamano="sm" icono="plus" onClick={() => setForm({ id: 0 })}>Registrar la primera empresa</Boton> : undefined} />
        : <>
          <div className="ck-card ck-tools print:hidden max-md:flex-col max-md:items-stretch">
            <div className="ck-tools__left">
              {perm?.eliminar && <label className="ck-check-all"><input type="checkbox" checked={todasSel} onChange={(e) => setSel(e.target.checked ? ids : [])} /> Seleccionar todas</label>}
              {sel.length > 0 && <><span className="ck-bulk__count"><b>{sel.length}</b> seleccionada(s)</span>
                <Boton variante="danger-ghost" tamano="sm" icono="trash-2" onClick={() => void aPapelera(sel, sel.length === 1 ? d?.filas.find((x) => x.id === sel[0])?.nombre ?? null : null, () => setSel([]))}>Eliminar selección</Boton></>}
            </div>
            <div className="ck-tools__right">
              <span className="ck-mini-note">{d?.total ?? '…'} empresa{d?.total === 1 ? '' : 's'}{hayFiltros ? ' con este filtro' : ''}</span>
              {perm?.eliminar && !!d?.total && <Boton variante="danger-ghost" tamano="sm" icono="trash-2" title="Mueve a la papelera todas las empresas del filtro actual" onClick={() => void eliminarTodo()}>Eliminar todo</Boton>}
            </div>
          </div>
          <div className={CUADRICULA} aria-busy={cargando}>
            {!d ? <div className="eco-esqueleto"><i /><i /><i /></div> : d.filas.map((e) => (
              <Tarjeta key={e.id} e={e} perm={d.perm} sel={sel.includes(e.id)} editar={() => setForm({ id: e.id })}
                alSel={(v) => setSel((a) => (v ? [...a, e.id] : a.filter((x) => x !== e.id)))} />
            ))}
          </div>
          {d && paginas > 1 && <div className="ck-card"><Paginacion pagina={f.p} paginas={paginas} total={d.total} desde={(f.p - 1) * d.porPagina + 1}
            hasta={Math.min(f.p * d.porPagina, d.total)} onIr={(p) => poner({ p })} /></div>}
        </>}
      <ModalPlantillas abierto={modal === 'plantillas'} onCerrar={() => setModal('')} />
      <ModalPapelera abierto={modal === 'papelera'} onCerrar={() => setModal('')} />
      <FormEmpresa abierto={!!form} id={form?.id ?? 0} sectores={d?.sectores ?? []} onCerrar={() => setForm(null)} onGuardado={() => setForm(null)} />
      <EnviosEval />
    </div>
  );
}
