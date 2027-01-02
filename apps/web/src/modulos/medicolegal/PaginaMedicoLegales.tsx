import { useEffect, useState } from 'react';
import { Vacio } from '@/components/ecognia/Vacio';
import { useSearchParams } from 'react-router-dom';
import { useNavegacion } from '@/marco/navegacion';
import { useAuth } from '@/auth/AuthContext';
import { AccionesCabecera, Apilado, BarraHerramientas, Boton, CabeceraPagina, Cargando, ConteoElegidos, FranjaResumen, IndicadorVivo, Lista as ListaKit, Pagina, Paginacion, PestanasGoo, nf, toast } from '@/kit';
import { usePapeleraDe } from '../papelera/enlace';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { papelera } from './acciones';
import { Analisis } from './Analisis';
import { Asistente } from './Asistente';
import { Detalle } from './Detalle';
import { useEvento, type EventosDl } from './eventos';
import { csvDl, excelDl } from './exportar';
import { Filtros, LIMPIO } from './Filtros';
import { Lista } from './Lista';
import { ModalCorreo } from './ModalCorreo';
import { ModalZip } from './ModalZip';
import { PulsoDl, cifrasDl } from './Pulso';
import { PESTANAS } from './util';

/**
 * Documentos médico-legales · bandeja: pulso, pestañas por estado con conteo,
 * búsqueda y filtros en la URL, lista → tarjetas, selección con acciones en la barra de la lista, panel de detalle (?doc=N), asistente
 * «Nuevo documento» (?nuevo=1&patient_id=N), análisis, exportaciones, ZIP y «en vivo» cada 60 s.
 */
const PREF = 'dlg_pref';
const pref = (): { per?: string; orden?: string } => { try { return JSON.parse(localStorage.getItem(PREF) || '{}'); } catch { return {}; } };

export default function PaginaMedicoLegales() {
  const verPapelera = usePapeleraDe('medico_legales');
  const [sp, setSp] = useSearchParams();
  const enApps = useNavegacion() === 'apps'; // map-4: la acción principal ya está en el menú propio de arriba
  const { usuario } = useAuth();
  const pr = pref();
  const f = Object.fromEntries(api.CAMPOS.map((k) => [k, sp.get(k) ?? ''])) as api.FiltrosDl;
  f.per ||= String(pr.per || 20); f.orden ||= pr.orden || 'fecha_desc'; f.page ||= '1';
  const [sel, setSel] = useState<number[]>([]);
  const [doc, setDoc] = useState(Number(sp.get('doc')) || 0);
  const [nuevo, setNuevo] = useState<EventosDl['nuevo'] | null>(null);
  const [correo, setCorreo] = useState<EventosDl['correo'] | null>(null);
  const [zip, setZip] = useState<EventosDl['zip'] | null>(null);
  const { datos: op, error: eOp, recargar: rOp } = useConsulta(api.CLAVE_OPC, api.opciones, { mantener: true });
  const { datos: st } = useConsulta(api.claveStats('6m'), () => api.stats(api.claveStats('6m')), { mantener: true, cadaMs: 60_000 });
  const kl = api.claveLista({ ...f, page: f.page === '1' ? '' : f.page });
  const lista = useConsulta(kl, () => api.lista(kl), { mantener: true, cadaMs: 60_000 });

  const poner = (c: Partial<api.FiltrosDl>, conPagina = false) => {
    const n = new URLSearchParams(sp), todo = { ...(conPagina ? {} : { page: '' }), ...c };
    for (const [k, v] of Object.entries(todo)) {
      const def = (k === 'per' && v === '20') || (k === 'orden' && v === 'fecha_desc') || (k === 'page' && Number(v) <= 1);
      if (!v || def) n.delete(k); else n.set(k, String(v));
    }
    setSp(n, { replace: true });
    if (c.per || c.orden) try { localStorage.setItem(PREF, JSON.stringify({ per: c.per ?? f.per, orden: c.orden ?? f.orden })); } catch { /* sin almacenamiento */ }
  };
  const verDoc = (id: number) => { setDoc(id); const n = new URLSearchParams(sp); if (id) n.set('doc', String(id)); else n.delete('doc'); setSp(n, { replace: true }); };
  useEvento('detalle', verDoc);
  useEvento('correo', setCorreo);
  useEvento('nuevo', setNuevo);
  useEvento('zip', setZip);
  useEvento('quitarSel', (ids) => { setSel((s) => s.filter((x) => !ids.includes(x))); if (ids.includes(doc)) verDoc(0); });
  useEffect(() => { // Enlaces de Pacientes / Historia clínica: ?nuevo=1&patient_id=N
    if (!op || !sp.get('nuevo')) return;
    if (op.perm.crear) {
      const pid = Number(sp.get('patient_id')) || 0;
      if (pid) void api.pacientes(`id:${pid}`).then((r) => setNuevo({ paciente: r.pacientes.find((x) => x.id === pid) ?? null })).catch(() => setNuevo({ paciente: null }));
      else setNuevo({ paciente: null });
    }
    const n = new URLSearchParams(sp); n.delete('nuevo'); n.delete('patient_id'); setSp(n, { replace: true });
  }, [op, sp.get('nuevo')]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!op) return <Pagina>{eOp ? <Vacio caso="error" titulo="No se pudieron abrir los documentos médico-legales" detalle={eOp} onReintentar={() => void rOp()} /> : <Cargando clase="p-4" />}</Pagina>;
  const p = op.perm, d = lista.datos, hayFiltro = !!(f.q || f.tipo || f.proc || f.medico || f.desde || f.hasta || f.firmante || f.modo);
  const filtroExp = { ...f, page: '', per: '' };
  const err = (e: unknown) => toast('error', (e as Error).message);
  const pestanas = <PestanasGoo etiqueta="Estado del documento" activa={f.estado || 'todos'} onCambiar={(v) => poner({ estado: v === 'todos' ? '' : v })}
    pestanas={PESTANAS.map((t) => ({ ...t, contador: d?.conteo[t.valor as 'todos'] ?? undefined }))} />;
  return (
    <Pagina>
      <CabeceraPagina icono="file-signature" titulo="Documentos médico-legales" sub="Consentimientos y documentos firmados en el pad o por el propio paciente. Cada uno guarda su huella de integridad y su historia."
        acciones={<AccionesCabecera etiquetaMas="Más acciones" celular={[]} mas={[
          p.plantillas && { ico: 'file-text', txt: 'Plantillas', href: '/plantillas?pestana=legales' }, p.plantillas && '-',
          { ico: 'file-spreadsheet', txt: 'Exportar Excel (filtro actual)', fn: () => { toast('info', 'Generando el Excel del filtro actual…'); void excelDl(filtroExp, usuario?.nombreCompleto ?? '').catch(err); } },
          { ico: 'download', txt: 'Exportar CSV (filtro actual)', fn: () => void csvDl(filtroExp).catch(err) },
          { ico: 'archive', txt: 'ZIP de PDFs del filtro', fn: () => setZip({ ids: null }) },
          verPapelera, p.eliminar && '-',
          p.eliminar && { ico: 'trash-2', txt: 'Enviar todo el filtro a la papelera', danger: true, fn: () => void papelera([], '', filtroExp, d?.total ?? 0).then((ok) => ok && setSel([])) }]}>
          {p.crear && !enApps && <Boton variante="primary" icono="plus" onClick={() => setNuevo({ paciente: null })}>Nuevo documento</Boton>}
        </AccionesCabecera>} />
      <FranjaResumen titulo="Pulso de médico-legales" pestanas={pestanas} cifras={cifrasDl(st, (c) => poner(c))}
        meta={<span title="Se actualiza solo cada minuto"><IndicadorVivo /></span>}>
        {(cerrar) => <PulsoDl s={st} filtrar={(c) => { cerrar(); poner(c); }} />}
      </FranjaResumen>
      <Apilado como="section">
        <Filtros f={f} poner={poner} op={op} />
        <ListaKit etiqueta="Documentos">
          <BarraHerramientas>
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              {sel.length > 0 ? <>
                <ConteoElegidos n={sel.length} texto="seleccionado(s)" />
                <Boton variante="soft" tamano="sm" icono="package" onClick={() => setZip({ ids: sel })}>ZIP de PDFs</Boton>
                {p.eliminar && <Boton variante="danger-ghost" tamano="sm" icono="trash-2" onClick={() => void papelera(sel).then((ok) => ok && setSel([]))}>Papelera</Boton>}
                <Boton variante="ghost" tamano="sm" onClick={() => setSel([])}>Quitar selección</Boton>
              </> : <span className="text-sm text-muted-foreground"><b className="text-foreground tabular-nums">{nf(d?.total ?? 0)}</b> documento(s) · márcalos para descargarlos juntos</span>}
            </div>
            {lista.actualizando && <span className="ml-auto size-2 rounded-full bg-primary animable:animate-pulse" role="status" aria-label="Actualizando" />}
          </BarraHerramientas>
          <Lista pie={d && d.total > 0 && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde_n} hasta={d.hasta_n} onIr={(n) => poner({ page: String(n) }, true)} />} d={d} error={lista.error} sel={sel} setSel={setSel} p={p} pendDias={op.pendDias} estado={f.estado} hayFiltro={hayFiltro}
            limpiar={() => poner(LIMPIO)} reintentar={() => api.refrescar()} />
        </ListaKit>
        <Analisis />
      </Apilado>
      {doc > 0 && <Detalle key={doc} id={doc} cerrar={() => verDoc(0)} p={p} />}
      {nuevo && <Asistente inicial={nuevo.paciente} op={op} cerrar={() => setNuevo(null)} alPendiente={() => poner({ estado: 'pendiente' })} />}
      <ModalCorreo doc={correo} cerrar={() => setCorreo(null)} />
      <ModalZip pedido={zip} filtro={filtroExp} cerrar={() => setZip(null)} />
    </Pagina>
  );
}
