import { useEffect, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { useNavegacion } from '@/marco/navegacion';
import type { DocFila, PacienteDocsFila, PaginaDocs as Pag } from '@ecovita/shared';
import { AccionesCabecera, Alternar, Apilado, BarraHerramientas, Boton, BotonIcono, CabeceraPagina, Cargando, ConteoElegidos, FranjaResumen, IndicadorVivo, Lista, Pagina, Paginacion, PestanasGoo, abrirMenu, confirmar, toast } from '@/kit';
import { Vacio } from '@/components/ecognia/Vacio';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { aPapelera } from './acciones';
import { Expediente } from './Expediente';
import { FiltrosDocs } from './Filtros';
import { TablaDocs, TablaPacientes } from './Lista';
import { Papelera } from './Papelera';
import { PulsoDocs, cifrasDocs } from './Pulso';
import { ModalEmitir, type PedidoEmitir } from './emitir/ModalEmitir';
import { HostDocs } from './envio/Host';
import { abrirZip } from './envio/util';
import { useEnlacesDocs } from './enlaces';

/**
 * Recetas y Órdenes (Parte B de Documentos clínicos, 26-dic-2026): cabecera, pestañas por tipo con las cifras y su
 * «Resumen», filtros (búsqueda con «/», médico, vigencia, fechas) y la lista del kit por documentos o por pacientes, con
 * selección y acciones masivas, expediente del paciente y el modal de emisión. El acento es el de Personalizar.
 */
const PESTANA_A_TIPO: Record<string, string> = { estudios: 'imagen', laboratorio: 'laboratorio', referimientos: 'interconsulta' };
const TIPO_A_PESTANA = Object.fromEntries(Object.entries(PESTANA_A_TIPO).map(([a, b]) => [b, a]));

function PantallaDocs({ ambito }: { ambito: api.Ambito }) {
  const [sp, setSp] = useSearchParams();
  const { key } = useLocation();
  const enApps = useNavegacion() === 'apps'; // map-4: «Nueva receta / orden» ya está en el menú propio de arriba
  const { datos: op, error: eOp, recargar: rOp } = useConsulta(api.CLAVE_OPC, api.opciones, { mantener: true });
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
  const verVig = (v: string) => poner({ vig: v });
  // map-4: la pestaña va en ?pestana también en Recetas, y un enlace del menú propio la cambia sin salir de la página
  const cambiarTipo = (t: string) => { poner({ tipo: t }); if (t) sp.set('pestana', TIPO_A_PESTANA[t] ?? t); else sp.delete('pestana'); setSp(sp, { replace: true }); };
  const deUrl = PESTANA_A_TIPO[sp.get('pestana') ?? ''] ?? (sp.get('pestana') ?? '');
  useEffect(() => { if (deUrl !== f.tipo) poner({ tipo: deUrl }); }, [deUrl, key]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!op) return <Pagina>{eOp ? <Vacio caso="error" titulo="No se pudo abrir esta pantalla" detalle={eOp} onReintentar={() => void rOp()} /> : <Cargando clase="p-4" />}</Pagina>;
  const ord = ambito === 'ordenes';
  const d = lista.datos;
  const filtrado = !!(f.q || f.medico || f.vig || f.desde || f.hasta);
  const quitar = () => { setQ(''); poner({ ...api.FILTROS0, tipo: f.tipo }); };
  const pag = d && d.total > 0 ? <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde_n} hasta={d.hasta_n} onIr={setPage} /> : null;
  const pestanas = <PestanasGoo etiqueta="Filtrar por tipo" activa={f.tipo || 'todos'} onCambiar={(v) => cambiarTipo(v === 'todos' ? '' : v)}
    pestanas={[{ valor: 'todos', etiqueta: 'Todos', icono: 'layers', contador: r?.total || undefined },
      ...tipos.map((t) => ({ valor: t.clave, etiqueta: t.label, icono: t.ico, color: t.color, contador: r?.total_por_tipo?.[t.clave] || undefined }))]} />;
  return (
    <Pagina>
      <CabeceraPagina icono={ord ? 'flask-conical' : 'pill'} titulo={ord ? 'Órdenes y referimientos' : 'Recetas'}
        sub={ord ? 'Estudios de imagen, laboratorio y referimientos. Cada uno sale en su propio PDF con QR de validación.' : 'Recetas, reposo, dieta e indicaciones generales. Cada una sale en su propio PDF con QR de validación.'}
        acciones={op.perm.crear && <AccionesCabecera celular={[!ord && { ico: 'pill', txt: 'Nueva receta', fn: () => setPedido({ modo: 'receta' }) }]}>
          {!ord && !enApps && <Boton variante="soft" icono="pill" onClick={() => setPedido({ modo: 'receta' })}>Nueva receta</Boton>}
          {!enApps && <Boton variante="primary" icono="clipboard-plus" onClick={() => setPedido({ modo: 'indicacion', tipo: f.tipo || undefined })}>{ord ? 'Nueva orden' : 'Nueva indicación'}</Boton>}
        </AccionesCabecera>} />
      <FranjaResumen titulo={ord ? 'Pulso de las órdenes' : 'Pulso de las recetas'} pestanas={pestanas} cifras={cifrasDocs(r, verVig)}
        meta={<span title="Se actualiza solo cada 30 segundos"><IndicadorVivo /></span>}>
        {(cerrar) => <PulsoDocs r={r} tipos={tipos} vigencia={(v) => { cerrar(); verVig(v); }} />}
      </FranjaResumen>
      <Apilado como="section">
        <FiltrosDocs f={f} op={op} q={q} setQ={setQ} poner={poner} quitar={quitar} />
        <Lista etiqueta={vista === 'documentos' ? 'Documentos' : 'Pacientes'}>
          <BarraHerramientas>
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <Alternar etiqueta="Vista" valor={vista} onCambiar={(v) => { setVista(v as typeof vista); setPage(1); setSel([]); }} opciones={[{ valor: 'documentos', etiqueta: 'Documentos' }, { valor: 'pacientes', etiqueta: 'Pacientes' }]} />
              {sel.length > 0 && vista === 'documentos' && <>
                <ConteoElegidos n={sel.length} texto="seleccionado(s)" />
                {op.perm.imprimir && <Boton variante="soft" tamano="sm" icono="printer" onClick={() => void api.abrirPdf(sel)}>Imprimir juntos</Boton>}
                {op.perm.imprimir && <Boton variante="ghost" tamano="sm" icono="package" onClick={() => abrirZip(sel)}>Descargar ZIP</Boton>}
                {op.perm.eliminar && <Boton variante="danger-ghost" tamano="sm" icono="trash-2" onClick={() => void aPapelera(sel, '').then((ok) => ok && setSel([]))}>Mover a la papelera</Boton>}
                <Boton variante="ghost" tamano="sm" onClick={() => setSel([])}>Quitar selección</Boton></>}
            </div>
            <div className="ml-auto flex items-center gap-2">
              {lista.actualizando && <span className="size-2 rounded-full bg-primary animable:animate-pulse" role="status" aria-label="Actualizando" />}
              <BotonIcono icono="ellipsis" etiqueta="Más opciones de la lista" onClick={(e) => abrirMenu(e.currentTarget, [
                op.perm.imprimir && { ico: 'package', txt: 'ZIP de los documentos filtrados', fn: () => void zipFiltro() },
                { ico: 'trash-2', txt: 'Papelera', fn: () => setPapAb(true) }])} />
            </div>
          </BarraHerramientas>
          {lista.error && !d ? <Vacio caso="error" titulo="No se pudo cargar la lista" detalle={lista.error} onReintentar={() => void lista.recargar()} />
            : !d ? <Cargando n={2} clase="p-4" /> : vista === 'documentos'
            ? <TablaDocs d={d as Pag<DocFila>} op={op} sel={sel} setSel={setSel} editar={(id) => setPedido({ editar: id })} verPac={setPid} filtrado={filtrado} limpiar={quitar} paginacion={pag} />
            : <TablaPacientes d={d as Pag<PacienteDocsFila>} op={op} verPac={setPid} paginacion={pag} />}
        </Lista>
      </Apilado>
      <Expediente pid={pid} ambito={ambito} op={op} onCerrar={() => setPid(null)} emitir={setPedido} editar={(id) => setPedido({ editar: id })} />
      <ModalEmitir ambito={ambito} op={op} pedido={pedido} onCerrar={() => setPedido(null)}
        alPapelera={(x) => void aPapelera([x.id], x.numero).then((ok) => ok && setPedido(null))} />
      <HostDocs puedeEnviar={op.perm.imprimir} />
      <Papelera abierto={papAb} onCerrar={() => setPapAb(false)} ambito={ambito} op={op} />
    </Pagina>
  );
}

export const PaginaRecetas = () => <PantallaDocs ambito="recetas" />;
export const PaginaOrdenes = () => <PantallaDocs ambito="ordenes" />;
