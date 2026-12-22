import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MODALIDADES_PACS, MODALIDAD_PACS, type ModalidadPacs, type PlantillaAdminPacs } from '@ecovita/shared';
import { AccionesCabecera, Alternar, Boton, BotonEnlace, Icono, PestanasGoo, Vacio, confirmar, nf, toast } from '@/kit';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { Migas } from '../comun/Bloques';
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
      const r = await confirmar({ title: '¿Enviar a la papelera?', text: `«${p.nombre}». Los informes ya escritos con ella no cambian. Podrás restaurarla desde Papelera.`, confirmButtonText: 'Enviar a la papelera', confirmButtonColor: 'danger' });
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

  const nueva = () => ir(api.rutas.plantilla('nueva', { modalidad: f.modalidad }));
  if (err) return <div className="ck-page"><Vacio error icono="circle-x" titulo="No se pudieron cargar las plantillas" detalle={String(err)}
    extra={<BotonEnlace variante="ghost" icono="arrow-left" href={api.rutas.lista}>Volver a PACS</BotonEnlace>} /></div>;
  const tabla = vista === 'tabla';
  return (
    <div className="ck-page ck-apilado">
      <Migas tramos={[{ t: 'PACS', a: api.rutas.lista, icono: 'monitor' }, { t: 'Plantillas de informe' }]} />
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="layout-template" /></span> Plantillas de informe</h1>
          <p className="ck-sub">Textos base por tipo de estudio. Salen en «Plantillas rápidas» al redactar el informe, separadas en Normal y Patológica.</p></div>
        <AccionesCabecera celular={[]} mas={[d && { ico: 'folder-tree', txt: 'Clasificar estudios', fn: () => setCatsAbierto(true) }]}>
          <BotonEnlace variante="ghost" icono="zap" href={api.rutas.frases}>Frases rápidas</BotonEnlace>
          <Boton variante="primary" icono="plus" onClick={nueva}>Nueva plantilla</Boton>
        </AccionesCabecera>
      </header>
      <PestanasGoo etiqueta="Modalidad" activa={f.modalidad} onCambiar={(v) => poner({ modalidad: v as ModalidadPacs, cat: '' })}
        pestanas={MODALIDADES_PACS.map((m) => ({ valor: m, etiqueta: m, icono: MODALIDAD_PACS[m].ico, contador: conteo[m] ? nf(conteo[m]!) : undefined }))} />
      {d && <BarraCategorias cats={cats} n={l.nCat} base={l.baseCat} valor={f.cat} onCambiar={(v) => poner({ cat: v })} />}
      <Filtros f={f} q={q} setQ={setQ} poner={poner} limpiar={limpiar} hay={hayFiltros} n={l.clas} tipos={l.tipos} />
      <div className={cn('grid items-start gap-6', !tabla && 'xl:grid-cols-3')}>
        <section className="grid min-w-0 gap-4 xl:col-span-2" aria-live="polite">
          {!d ? <div className="grid gap-4" aria-busy="true"><Skeleton className="h-10" /><Skeleton className="h-64" /></div>
            : <>
              <div className="flex flex-wrap items-center justify-between gap-2"><p className="m-0 text-sm font-semibold text-muted-foreground"><b className="text-foreground">{nf(total)}</b> {total === 1 ? 'plantilla' : 'plantillas'} de {MODALIDAD_PACS[f.modalidad].l}{hayFiltros ? <> · mostrando <b className="text-foreground">{nf(tabla ? visibles : l.lista.length)}</b> con este filtro</> : null}</p>
                {!tabla && l.lista.length > 1 && <span className="ml-auto inline-flex items-center gap-2 text-xs text-muted-foreground max-sm:hidden [&>svg]:size-3.5"><Icono n="hand" /> Arrastra una tarjeta para cambiar el orden</span>}
                <Alternar etiqueta="Vista" valor={vista} onCambiar={(v) => cambiarVista(v as Vista)}
                  opciones={[{ valor: 'tarjetas', etiqueta: 'Tarjetas', icono: 'layout-grid' }, { valor: 'tabla', etiqueta: 'Tabla', icono: 'list' }]} /></div>
              {!tabla && l.lista.length ? <Tarjetas lista={l.lista} pagina={f.pag} irPagina={(n) => poner({ pag: n })} a={a} modalidad={f.modalidad} reordenar={a.reordenar}
                catDe={(p) => cats.find((c) => c.id === catDe(d, f.modalidad, p.tipo)) ?? null} /> :
              tabla && grupos.length ? grupos.map((g) => <Grupo key={g.tipo} g={g} cats={cats} a={a} modalidad={f.modalidad} filtrado={hayFiltros} />)
                : <Vacio icono="layout-template" titulo={hayFiltros ? 'Ninguna plantilla coincide con los filtros' : `Todavía no hay plantillas de ${MODALIDAD_PACS[f.modalidad].l}`}
                  extra={hayFiltros ? <Boton variante="ghost" icono="filter-x" onClick={() => { setQ(''); limpiar(); }}>Quitar filtros</Boton>
                    : <Boton variante="primary" icono="plus" onClick={nueva}>Crear la primera</Boton>} />}
            </>}
        </section>
        <aside className={cn('grid min-w-0 gap-6', tabla ? 'md:grid-cols-2' : 'xl:sticky xl:top-4')}>{d && <Cobertura d={d} modalidad={f.modalidad} tipos={op?.tipos[f.modalidad] ?? []} cats={cats} />}<Consejos /></aside>
      </div>
      {ver && <VistaPrevia titulo={ver.nombre} subtitulo={[ver.modalidad, ver.tipo || 'Sin tipo de estudio', ver.clasificacion === 'patologica' ? 'Patológica' : 'Normal'].join(' · ')}
        obtener={() => import('../pdf/ejemplo').then((m) => m.docPlantilla(ver, ver.modalidad, ver.tipo))} onCerrar={() => setVer(null)}
        acciones={<BotonEnlace variante="soft" icono="pencil" href={api.rutas.plantilla(ver.id)}>Editar</BotonEnlace>} />}
      {catsAbierto && d && <Clasificar d={d} modalidad={f.modalidad} tipos={tiposCat} onCerrar={() => setCatsAbierto(false)} cambio={cambio} />}
    </div>
  );
}
