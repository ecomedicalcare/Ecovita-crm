import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MODALIDADES_PACS, MODALIDAD_PACS, type ModalidadPacs, type PlantillaAdminPacs } from '@ecovita/shared';
import { Alternar, Boton, Icono, PestanasGoo, confirmar, nf, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { VistaPrevia } from '../informe/VistaPrevia';
import { Grupo, type AccionesPl } from './Grupo';
import { Cobertura, Consejos } from './Cobertura';
import { Categorias } from './Categorias';
import { moverEnTipo, useFiltros, useGrupos } from './usePlantillas';
import '../pacs.css';
import './plantillas.css';

/**
 * Plantillas de informe (pacs-plantillas-admin.php → /pacs/plantillas): pestañas por modalidad con su conteo, filtros
 * (texto, categoría, Normal/Patológica, estado), la lista agrupada por tipo de estudio y, al lado, la cobertura del
 * catálogo y consejos. Crear y editar abren su propia página; la vista previa es el documento del informe con un
 * paciente de ejemplo. Pide puede_editar_pacs.
 */
const error = (e: unknown) => toast('error', e instanceof Error ? e.message : String(e));
type Vista = 'tarjetas' | 'tabla';
const leerVista = (): Vista => { try { return localStorage.getItem('pacsPlVista') === 'tabla' ? 'tabla' : 'tarjetas'; } catch { return 'tarjetas'; } };

export default function PaginaPlantillas() {
  const ir = useNavigate(), { f, poner, limpiar, hayFiltros } = useFiltros();
  const { datos: op } = useConsulta(api.CLAVE_OPC, api.opciones);
  const { datos: d, error: err, recargar } = useConsulta(api.CLAVE_PLANTILLAS, api.plantillas, { mantener: true });
  const { grupos, total, visibles, cats, conteo } = useGrupos(d, f);
  const [q, setQ] = useState(f.q), [ver, setVer] = useState<PlantillaAdminPacs | null>(null), [catsAbierto, setCatsAbierto] = useState(false), [vista, setVista] = useState<Vista>(leerVista);
  const cambiarVista = (v: Vista) => { setVista(v); try { localStorage.setItem('pacsPlVista', v); } catch { /* sin almacenamiento */ } };
  useEffect(() => { const t = window.setTimeout(() => { if (q !== f.q) poner({ q }); }, 220); return () => window.clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setQ(f.q); }, [f.modalidad]); // eslint-disable-line react-hooks/exhaustive-deps
  const cambio = () => { api.refrescar(); void recargar(); };

  const a: AccionesPl = {
    ver: (p) => setVer(p),
    activar: async (p) => {
      const r = await confirmar(p.activa ? { title: '¿Desactivar la plantilla?', text: `«${p.nombre}» dejará de aparecer al redactar informes. Podrás reactivarla cuando quieras.`, confirmButtonText: 'Desactivar' }
        : { icon: 'question', title: '¿Reactivar la plantilla?', text: `«${p.nombre}» volverá a aparecer en Plantillas rápidas.`, confirmButtonText: 'Reactivar' });
      if (!r.isConfirmed) return;
      try { const x = await api.enviar('activar_plantilla', { plantilla_id: p.id, activa: !p.activa }); toast('ok', x.msg ?? 'Listo'); cambio(); } catch (e) { error(e); }
    },
    papelera: async (p) => {
      const r = await confirmar({ title: '¿Enviar a la papelera?', text: `«${p.nombre}». Los informes ya escritos con ella no cambian. Podrás restaurarla desde Papelera.`, confirmButtonText: 'Enviar a la papelera', confirmButtonColor: '#dc2626' });
      if (!r.isConfirmed) return;
      try { const x = await api.enviar('papelera_plantilla', { plantilla_id: p.id }); toast('ok', x.msg ?? 'Listo'); cambio(); } catch (e) { error(e); }
    },
    mover: async (p, paso) => {
      if (!d) return; const ids = moverEnTipo(d, f.modalidad, p.id, paso); if (!ids) return;
      try { await api.enviar('reordenar_plantillas', { modalidad: f.modalidad, ids }); cambio(); } catch (e) { error(e); }
    },
    clasificar: async (tipo, cat) => { try { const x = await api.enviar('clasificar_estudio', { modalidad: f.modalidad, tipo_estudio: tipo, categoria_id: cat }); toast('ok', x.msg ?? 'Listo'); cambio(); } catch (e) { error(e); } },
  };

  if (err) return <div className="ck-page"><div className="ck-empty ck-empty--err"><div className="ck-empty__ico"><Icono n="circle-x" /></div>
    <div className="ck-empty__t">No se pudieron cargar las plantillas</div><div className="ck-empty__s">{String(err)}</div><Link className="ck-btn ck-btn--ghost" to={api.rutas.lista}>Volver a PACS</Link></div></div>;
  return (
    <div className="ck-page ck-apilado px-page pxp-page" style={{ ['--ck-acc' as string]: '#0891b2', ['--ck-acc2' as string]: '#67e8f9' }}>
      <nav className="px-crumb" aria-label="Ruta"><Link to={api.rutas.lista}><Icono n="monitor" /> PACS</Link><Icono n="chevron-right" /><span>Plantillas de informe</span></nav>
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="layout-template" /></span> Plantillas de informe</h1>
          <p className="ck-sub">Textos base por tipo de estudio. Salen en «Plantillas rápidas» al redactar el informe, separadas en Normal y Patológica.</p></div>
        <div className="ck-actions">
          <Boton variante="ghost" icono="folder-tree" onClick={() => setCatsAbierto(true)} disabled={!d}>Categorías</Boton>
          <Boton variante="primary" icono="plus" onClick={() => ir(api.rutas.plantilla('nueva', { modalidad: f.modalidad }))}>Nueva plantilla</Boton>
        </div>
      </header>
      <PestanasGoo className="px-tabs" etiqueta="Modalidad" activa={f.modalidad} onCambiar={(v) => poner({ modalidad: v as ModalidadPacs, cat: '' })}
        pestanas={MODALIDADES_PACS.map((m) => ({ valor: m, etiqueta: m, icono: MODALIDAD_PACS[m].ico, contador: conteo[m] ? nf(conteo[m]!) : undefined }))} />
      <section className="ck-card pxp-fil" role="search">
        <div className="ck-search pxp-fil__q"><Icono n="search" /><input type="search" className="ck-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre, tipo de estudio o texto…" aria-label="Buscar plantillas" autoComplete="off" /></div>
        {cats.length > 0 && <select className="ck-select" value={f.cat} onChange={(e) => poner({ cat: e.target.value })} aria-label="Categoría">
          <option value="">Todas las categorías</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}<option value="0">Sin categoría</option></select>}
        <Alternar etiqueta="Clasificación" valor={f.clas} onCambiar={(v) => poner({ clas: v as typeof f.clas })}
          opciones={[{ valor: 'todas', etiqueta: 'Todas' }, { valor: 'normal', etiqueta: 'Normal', icono: 'circle-check' }, { valor: 'patologica', etiqueta: 'Patológica', icono: 'triangle-alert' }]} />
        <select className="ck-select" value={f.estado} onChange={(e) => poner({ estado: e.target.value as typeof f.estado })} aria-label="Estado">
          <option value="">Activas e inactivas</option><option value="1">Solo activas</option><option value="0">Solo inactivas</option></select>
        {hayFiltros && <Boton variante="ghost" icono="filter-x" onClick={() => { setQ(''); limpiar(); }}>Quitar filtros</Boton>}
      </section>
      <div className={`pxp-layout${vista === 'tabla' ? ' is-tabla' : ''}`}>
        <section className="pxp-main ck-apilado" aria-live="polite">
          {!d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
            : <>
              <div className="pxp-barra"><p className="pxp-resumen">{hayFiltros ? `${nf(visibles)} de ${nf(total)} plantillas de ${MODALIDAD_PACS[f.modalidad].l}` : `${nf(total)} plantillas de ${MODALIDAD_PACS[f.modalidad].l}`}
                {hayFiltros && total > 0 && <span className="ck-muted"> · el orden se cambia sin filtros</span>}</p>
                <Alternar etiqueta="Vista" valor={vista} onCambiar={(v) => cambiarVista(v as Vista)}
                  opciones={[{ valor: 'tarjetas', etiqueta: 'Tarjetas', icono: 'layout-grid' }, { valor: 'tabla', etiqueta: 'Tabla', icono: 'list' }]} /></div>
              {grupos.length ? grupos.map((g) => <Grupo key={g.tipo} g={g} cats={cats} a={a} modalidad={f.modalidad} filtrado={hayFiltros} vista={vista} />)
                : <div className="ck-card ck-empty"><div className="ck-empty__ico"><Icono n="layout-template" /></div>
                  <div className="ck-empty__t">{hayFiltros ? 'Ninguna plantilla coincide con los filtros' : `Todavía no hay plantillas de ${MODALIDAD_PACS[f.modalidad].l}`}</div>
                  {hayFiltros ? <Boton variante="ghost" icono="filter-x" onClick={() => { setQ(''); limpiar(); }}>Quitar filtros</Boton>
                    : <Link className="ck-btn ck-btn--primary" to={api.rutas.plantilla('nueva', { modalidad: f.modalidad })}><Icono n="plus" /> Crear la primera</Link>}</div>}
            </>}
        </section>
        <aside className="pxp-side ck-apilado">{d && <Cobertura d={d} modalidad={f.modalidad} tipos={op?.tipos[f.modalidad] ?? []} cats={cats} />}<Consejos /></aside>
      </div>
      {ver && <VistaPrevia titulo={ver.nombre} subtitulo={[ver.modalidad, ver.tipo || 'Sin tipo de estudio', ver.clasificacion === 'patologica' ? 'Patológica' : 'Normal'].join(' · ')}
        obtener={() => import('../pdf/ejemplo').then((m) => m.docPlantilla(ver, ver.modalidad, ver.tipo))} onCerrar={() => setVer(null)}
        acciones={<Link className="ck-btn ck-btn--soft" to={api.rutas.plantilla(ver.id)}><Icono n="pencil" /> Editar</Link>} />}
      {catsAbierto && d && <Categorias d={d} modalidad={f.modalidad} onCerrar={() => setCatsAbierto(false)} cambio={cambio} />}
    </div>
  );
}
