import { useEffect, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { useNavegacion } from '@/marco/navegacion';
import type { MedFila, MedFicha } from '@ecovita/shared';
import { AccionesCabecera, Apilado, BarraHerramientas, Boton, BotonIcono, Buscador, CabeceraPagina, Cargando, FranjaResumen, Lista, Pagina, Paginacion, PestanasGoo, Seleccion, Tarjeta, abrirMenu, confirmar, hayCapaAbierta, toast } from '@/kit';
import { Vacio } from '@/components/ecognia/Vacio';
import { Categorias } from './Categorias';
import { useConsulta } from '@/lib/consulta';
import { useMarco } from '@/marco/useDatosMarco';
import * as api from './api';
import { Ficha } from './Ficha';
import { ModalImportar } from './ModalImportar';
import { ModalMed, type PedidoMed } from './ModalMed';
import { PulsoVad, cifrasVad } from './Pulso';
import { TablaVad } from './Tabla';
import { VISTAS } from './util';
import { excelVad } from './xlsx';

/**
 * Vademécum (Parte B de Documentos clínicos, 26-dic-2026, con las piezas del kit): el catálogo de medicamentos que alimenta las recetas. Pulso del catálogo, vistas (todos,
 * con receta, venta libre, controlados, fichas incompletas, desactivados), búsqueda con «/», categoría, forma y orden,
 * chips de categorías, ficha técnica con uso real y «Recetar», nuevo/editar, desactivar/reactivar, importar y Excel.
 * URL como el CRM: ?q ?vista ?categoria ?forma ?orden ?ver=ID (y ?controlado=1 de la versión vieja).
 */
const ORDENES = [{ valor: 'az', etiqueta: 'Nombre A → Z' }, { valor: 'za', etiqueta: 'Nombre Z → A' }, { valor: 'uso', etiqueta: 'Más recetados' }, { valor: 'recientes', etiqueta: 'Agregados recientemente' }];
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
  // map-4: el menú propio de la vista Aplicaciones elige la vista (?vista=) y abre «Nuevo medicamento» (?nuevo=1)
  const { key } = useLocation(), enApps = useNavegacion() === 'apps';
  useEffect(() => {
    const v = sp.get('vista') ?? 'todos';
    if (VISTAS.some((x) => x.valor === v) && v !== f.vista) { setF((x) => ({ ...x, vista: v })); setPage(1); }
    if (sp.has('nuevo')) { setMed({ id: 0 }); setSp((s) => { s.delete('nuevo'); return s; }, { replace: true }); }
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const centro = useMarco()?.clinica?.nombreCom || 'Ecognia';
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
    const k = (e: KeyboardEvent) => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement as HTMLElement)?.tagName ?? '') && !hayCapaAbierta()) { e.preventDefault(); document.getElementById('vdBuscar')?.focus(); } };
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
  const quitar = () => { setQ(''); poner({ q: '', categoria: '', forma: '', orden: 'az' }); };
  const pag = d && d.total > 0 ? <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde_n} hasta={d.hasta_n} onIr={setPage} /> : null;
  const pestanas = <PestanasGoo etiqueta="Vista del catálogo" activa={f.vista} onCambiar={(v) => poner({ vista: v })}
    pestanas={VISTAS.map((v) => ({ ...v, contador: cuenta[v.valor] || undefined, aviso: v.valor === 'incompletos' && cuenta.incompletos ? 'warn' as const : undefined }))} />;
  return (
    <Pagina>
      <CabeceraPagina icono="book-marked" titulo="Vademécum" sub="El catálogo de medicamentos que alimenta las recetas. Una ficha completa (con su posología sugerida) hace que recetar sea un clic."
        acciones={<AccionesCabecera celular={[perm?.gestionar && { ico: 'file-up', txt: 'Importar', fn: () => setImp(true) },
          { ico: 'file-spreadsheet', txt: 'Excel: medicamentos activos', fn: () => void descargar(false) }, { ico: 'layers', txt: 'Excel: todo (con desactivados)', fn: () => void descargar(true) },
          perm?.gestionar && { ico: 'download', txt: 'Plantilla de importación', fn: () => void descargar(null) }]}>
          {perm?.gestionar && <Boton variante="ghost" icono="file-up" onClick={() => setImp(true)}>Importar</Boton>}
          <Boton variante="ghost" icono="file-spreadsheet" onClick={(e) => abrirMenu(e.currentTarget, [
            { ico: 'file-spreadsheet', txt: 'Medicamentos activos', fn: () => void descargar(false) }, { ico: 'layers', txt: 'Todo (con desactivados)', fn: () => void descargar(true) },
            perm?.gestionar && '-', perm?.gestionar && { ico: 'download', txt: 'Plantilla de importación', fn: () => void descargar(null) }])}>Descargar Excel</Boton>
          {perm?.gestionar && !enApps && <Boton variante="primary" icono="plus" onClick={() => setMed({ id: 0 })}>Nuevo medicamento</Boton>}
        </AccionesCabecera>} />
      <FranjaResumen titulo="Pulso del catálogo" pestanas={pestanas} cifras={cifrasVad(r, (v) => poner({ vista: v }))}>
        <PulsoVad r={r} />
      </FranjaResumen>
      <Apilado como="section">
        <Tarjeta como="section" libre clase="flex flex-col gap-4 p-4" role="search" aria-label="Buscar y filtrar medicamentos">
          <div className="flex flex-wrap items-center justify-end gap-2 max-sm:*:basis-full">
            <Buscador id="vdBuscar" valor={q} onCambiar={setQ} tecla="/" etiqueta="Buscar medicamentos" clase="basis-72" placeholder="Nombre comercial, principio activo, categoría o laboratorio…" />
            <Seleccion aria-label="Forma farmacéutica" className="min-w-0 basis-48" valor={f.forma} onCambiar={(v) => poner({ forma: v })}
              opciones={[{ valor: '', etiqueta: 'Todas las formas' }, ...(r?.formas ?? []).map((x) => ({ valor: x, etiqueta: x }))]} />
            <Seleccion aria-label="Ordenar" className="min-w-0 basis-48" valor={f.orden} onCambiar={(v) => poner({ orden: v })} opciones={ORDENES} />
            <BotonIcono icono="filter-x" etiqueta="Quitar filtros" disabled={!filtrado && f.orden === 'az'} onClick={quitar} />
          </div>
          {!!r?.categorias.length && <Categorias cats={r.categorias} activa={f.categoria} elegir={(c) => poner({ categoria: c })} />}
        </Tarjeta>
        <Lista etiqueta="Medicamentos">
          <BarraHerramientas>
            <span className="text-xs text-muted-foreground">Toca un medicamento para ver su ficha técnica · 12 por página</span>
            {lista.actualizando && <span className="ml-auto size-2 rounded-full bg-primary animable:animate-pulse" role="status" aria-label="Actualizando" />}
          </BarraHerramientas>
          {lista.error && !d ? <Vacio caso="error" titulo="No se pudo cargar el catálogo" detalle={lista.error} onReintentar={() => void lista.recargar()} />
            : !d || !perm ? <Cargando n={2} clase="p-4" />
            : <TablaVad d={d} perm={perm} vista={f.vista} ver={setVer} editar={(id) => setMed({ id })} estado={(m, a) => void estado(m, a)} filtrado={filtrado} paginacion={pag}
              limpiar={() => { setQ(''); poner({ q: '', categoria: '', forma: '' }); }} />}
        </Lista>
      </Apilado>
      {perm && <Ficha id={ver} perm={perm} onCerrar={() => setVer(null)} editar={(id, enfocar) => setMed({ id, enfocar })} estado={(m, a) => void estado(m, a)} />}
      <ModalMed pedido={med} r={r} onCerrar={() => setMed(null)} alGuardar={(id) => setVer(id)} reactivar={(id, n) => void estado({ id, nombre_comercial: n }, true)} />
      <ModalImportar abierto={imp} onCerrar={() => setImp(false)} centro={centro} alTerminar={() => undefined} />
    </Pagina>
  );
}
