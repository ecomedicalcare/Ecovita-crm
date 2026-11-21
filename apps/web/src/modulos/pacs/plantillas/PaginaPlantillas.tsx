import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MODALIDADES_PACS, MODALIDAD_PACS, type ModalidadPacs, type PlantillaAdminPacs } from '@ecovita/shared';
import { Alternar, Boton, Icono, PestanasGoo, confirmar, nf, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import * as api from '../api';
import { VistaPrevia } from '../informe/VistaPrevia';
import { Grupo, type AccionesPl } from './Grupo';
import { Cobertura, Consejos } from './Cobertura';
import { Clasificar } from './Clasificar';
import { BarraCategorias, Filtros } from './Filtros';
import { Tarjetas } from './Tarjetas';
import { porOrden, useLista } from './lista';
import { catDe, moverEnTipo, useFiltros, useGrupos } from './usePlantillas';
import './plantillas-2.css';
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
  const tiposCat = op?.tipos[f.modalidad] ?? [], l = useLista(d, f, tiposCat);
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
    reordenar: async (vis) => {
      if (!d) return; const todas = porOrden(d, f.modalidad).map((p) => p.id), set = new Set(vis); let k = 0;
      const ids = todas.map((id) => (set.has(id) ? vis[k++]! : id));
      await api.enviar('reordenar_plantillas', { modalidad: f.modalidad, ids }); cambio();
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
          <Boton variante="primary" icono="plus" onClick={() => ir(api.rutas.plantilla('nueva', { modalidad: f.modalidad }))}>Nueva plantilla</Boton>
        </div>
      </header>
      <PestanasGoo className="px-tabs" etiqueta="Modalidad" activa={f.modalidad} onCambiar={(v) => poner({ modalidad: v as ModalidadPacs, cat: '' })}
        pestanas={MODALIDADES_PACS.map((m) => ({ valor: m, etiqueta: m, icono: MODALIDAD_PACS[m].ico, contador: conteo[m] ? nf(conteo[m]!) : undefined }))} />
      {d && <BarraCategorias cats={cats} n={l.nCat} base={l.baseCat} valor={f.cat} onCambiar={(v) => poner({ cat: v })} clasificar={() => setCatsAbierto(true)} />}
      <Filtros f={f} q={q} setQ={setQ} poner={poner} limpiar={limpiar} hay={hayFiltros} n={l.clas} tipos={l.tipos} />
      <div className={`pxp-layout${vista === 'tabla' ? ' is-tabla' : ''}`}>
        <section className="pxp-main ck-apilado" aria-live="polite">
          {!d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
            : <>
              <div className="pxp-barra"><p className="pxp-resumen"><b>{nf(total)}</b> plantilla(s) de {MODALIDAD_PACS[f.modalidad].l}{hayFiltros ? <> · mostrando <b>{nf(vista === 'tabla' ? visibles : l.lista.length)}</b> con este filtro</> : null}</p>
                {vista === 'tarjetas' && l.lista.length > 1 && <span className="pxp-resumen__drag"><Icono n="hand" /> Arrastra una tarjeta para cambiar el orden</span>}
                <Alternar etiqueta="Vista" valor={vista} onCambiar={(v) => cambiarVista(v as Vista)}
                  opciones={[{ valor: 'tarjetas', etiqueta: 'Tarjetas', icono: 'layout-grid' }, { valor: 'tabla', etiqueta: 'Tabla', icono: 'list' }]} /></div>
              {vista === 'tarjetas' && l.lista.length ? <Tarjetas lista={l.lista} pagina={f.pag} irPagina={(n) => poner({ pag: n })} a={a} modalidad={f.modalidad} reordenar={a.reordenar}
                catDe={(p) => cats.find((c) => c.id === catDe(d, f.modalidad, p.tipo)) ?? null} /> :
              vista === 'tabla' && grupos.length ? grupos.map((g) => <Grupo key={g.tipo} g={g} cats={cats} a={a} modalidad={f.modalidad} filtrado={hayFiltros} vista={vista} />)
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
      {catsAbierto && d && <Clasificar d={d} modalidad={f.modalidad} tipos={tiposCat} onCerrar={() => setCatsAbierto(false)} cambio={cambio} />}
    </div>
  );
}
