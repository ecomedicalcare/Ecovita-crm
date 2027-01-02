import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useNavegacion } from '@/marco/navegacion';
import { AccionesCabecera, Apilado, BarraHerramientas, Boton, BotonEnlace, BotonIcono, CabeceraPagina, Cargando, ConteoElegidos, EstadoCarga, FranjaResumen, IndicadorVivo, Lista, Pagina, Paginacion, PestanasGoo, nf, toast } from '@/kit';
import { usePapeleraDe } from '../papelera/enlace';
import { Vacio } from '@/components/ecognia/Vacio';
import { descargarArchivo } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { enviarLote, papeleraCert } from './acciones';
import { abrirCert, abrirDashboard, abrirZip } from './eventos';
import { HostCert } from './Host';
import { useAccCert, useOpcEstado } from './useAcc';
import { PulsoCertificados, cifrasCert } from './Pulso';
import { FiltrosCert } from './Filtros';
import { TablaCert } from './Tabla';
import { PESTANAS } from './util';

/**
 * Certificados médicos (modo lista): pulso, pestañas por estado con conteo, filtros que se aplican solos
 * (búsqueda con «/» a los 650 ms), selección con acciones masivas, tabla con anillo de vigencia y menús ⋮ como el CRM.
 */
const CLAVES = ['q', 'tipo', 'estado', 'medico', 'empresa', 'paciente', 'desde', 'hasta', 'fecha', 'apostilla'] as const;
export default function PaginaCertificados() {
  const papelera = usePapeleraDe('certificados');
  const [sp, setSp] = useSearchParams();
  const enApps = useNavegacion() === 'apps'; // map-4: la acción principal ya está en el menú propio de arriba
  const a = useAccCert(), oe = useOpcEstado();
  const f: api.FiltrosCert = { ...api.FILTROS0, ...Object.fromEntries(CLAVES.map((k) => [k, sp.get(k) ?? ''])), medico: Number(sp.get('medico')) || 0, empresa: Number(sp.get('empresa')) || 0, paciente: Number(sp.get('paciente')) || 0 };
  const page = Number(sp.get('p')) || 1;
  const [q, setQ] = useState(f.q);
  const [sel, setSel] = useState<number[]>([]);
  const { datos: pul } = useConsulta(api.CLAVE_PULSO, api.pulso, { mantener: true, cadaMs: 60_000 });
  const kl = api.claveLista(f, page);
  const lista = useConsulta(kl, () => api.lista(kl), { mantener: true, cadaMs: 30_000 });
  const poner = (c: Partial<Record<(typeof CLAVES)[number] | 'p', string | number>>) => {
    const n = new URLSearchParams(sp);
    for (const [k, v] of Object.entries({ p: '', ...c })) { if (v === '' || v === 0 || v == null) n.delete(k); else n.set(k, String(v)); }
    setSp(n, { replace: true }); setSel([]);
  };
  const quitar = () => { setQ(''); setSp(new URLSearchParams(), { replace: true }); setSel([]); };

  useEffect(() => { const t = window.setTimeout(() => { if (q.trim() !== f.q) poner({ q: q.trim() }); }, 650); return () => window.clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // Enlaces directos: ?nuevo=1&pid=…, ?editar=id, ?renovar=id (Historia clínica, ficha del paciente)
    if (!a) return;
    const nuevo = sp.get('nuevo'), ed = Number(sp.get('editar')), re = Number(sp.get('renovar'));
    if (!nuevo && !ed && !re) return;
    if (nuevo && a.op.perm.crear) abrirCert({ modo: 'nuevo', pid: Number(sp.get('pid')) || null });
    else if (ed) abrirCert({ modo: 'editar', id: ed });
    else if (re) abrirCert({ modo: 'renovar', id: re, numero: '' });
    ['nuevo', 'pid', 'editar', 'renovar'].forEach((k) => sp.delete(k)); setSp(sp, { replace: true });
  }, [a, sp.get('nuevo')]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!a && oe.error) return <Pagina><EstadoCarga q={oe} titulo="No se pudo abrir Certificados" /></Pagina>;
  if (!a) return <Pagina><Cargando clase="p-4" /></Pagina>;
  const { op } = a, d = lista.datos, p = op.perm;
  const hayFiltro = CLAVES.some((k) => !!f[k]);
  const csv = () => void descargarArchivo(api.urlCsv(f), `certificados_${new Date().toISOString().slice(0, 10)}.csv`).catch((e: Error) => toast('error', e.message));
  const borrarPagina = () => { const ids = d?.items.map((c) => c.id) ?? []; if (!ids.length) return toast('info', 'No hay certificados para eliminar.'); void papeleraCert(ids, '', true); };
  const pag = d && d.total > 0 ? <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde_n} hasta={d.hasta_n} onIr={(n) => poner({ p: n > 1 ? n : '' })} /> : null;
  const pestanas = <PestanasGoo etiqueta="Estado" activa={f.estado || 'todos'} onCambiar={(v) => poner({ estado: v === 'todos' ? '' : v })}
    pestanas={PESTANAS.map((t) => ({ ...t, contador: d?.tabs[t.valor] || undefined }))} />;
  return (
    <Pagina>
      <CabeceraPagina icono="scroll-text" titulo="Certificados médicos" sub="Emisión, envío y validación por QR de certificados escolares, laborales, de viaje, aptitud física y buena salud."
        acciones={<AccionesCabecera etiquetaMas="Más opciones" celular={[]} mas={[
          { ico: 'chart-column', txt: 'Dashboard', fn: abrirDashboard },
          { ico: 'sheet', txt: 'Exportar CSV del filtro', fn: csv },
          { ico: 'package', txt: 'Descarga masiva ZIP…', fn: () => abrirZip(null) },
          p.editar && { ico: 'layout-template', txt: 'Plantillas', href: '/plantillas?pestana=certificados' },
          papelera, p.eliminar && '-',
          p.eliminar && { ico: 'trash-2', txt: 'Eliminar los de esta página…', danger: true, fn: borrarPagina }]}>
          {p.editar && <BotonEnlace href="/plantillas?pestana=certificados" variante="ghost" icono="layout-template">Plantillas</BotonEnlace>}
          {p.crear && !enApps && <Boton variante="primary" icono="plus" onClick={() => abrirCert({ modo: 'nuevo' })}>Nuevo certificado</Boton>}
        </AccionesCabecera>} />
      <FranjaResumen titulo="Pulso de certificados" pestanas={pestanas} cifras={cifrasCert(pul, poner)}
        meta={<span title="Se actualiza solo cada minuto"><IndicadorVivo /></span>}>
        {(cerrar) => <PulsoCertificados d={pul} filtrar={(c) => { cerrar(); poner(c); }} />}
      </FranjaResumen>
      <Apilado como="section">
        <FiltrosCert f={f} op={op} q={q} setQ={setQ} poner={poner} quitar={quitar} hay={hayFiltro} />
        <Lista etiqueta="Certificados">
          <BarraHerramientas>
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              {sel.length > 0 ? <>
                <ConteoElegidos n={sel.length} texto="seleccionado(s)" />
                <Boton variante="soft" tamano="sm" icono="download" onClick={() => abrirZip(sel)}>PDF (ZIP)</Boton>
                <Boton variante="soft" tamano="sm" icono="mail" onClick={() => void enviarLote(sel, 'correo')}>Correo</Boton>
                <Boton variante="soft" tamano="sm" icono="message-circle" onClick={() => void enviarLote(sel, 'whatsapp')}>WhatsApp</Boton>
                {p.eliminar && <Boton variante="danger-ghost" tamano="sm" icono="trash-2" onClick={() => void papeleraCert(sel).then((ok) => ok && setSel([]))}>Eliminar</Boton>}
                <Boton variante="ghost" tamano="sm" onClick={() => setSel([])}>Quitar selección</Boton>
              </> : <span className="text-sm text-muted-foreground"><b className="text-foreground tabular-nums">{nf(d?.total ?? 0)}</b> certificado(s) · márcalos para enviarlos o descargarlos juntos</span>}
            </div>
            <div className="ml-auto flex items-center gap-2">
              {lista.actualizando && <span className="size-2 rounded-full bg-primary animable:animate-pulse" role="status" aria-label="Actualizando" />}
              <Boton variante="ghost" tamano="sm" icono="package" onClick={() => abrirZip(null)}>ZIP</Boton>
            </div>
          </BarraHerramientas>
          {lista.error && !d ? <Vacio caso="error" titulo="No se pudo cargar la lista" detalle={String(lista.error)} onReintentar={() => void lista.recargar()} />
            : !d ? <Cargando n={2} clase="p-4" />
            : <TablaCert d={d} sel={sel} setSel={setSel} a={a} hayFiltro={hayFiltro} quitarFiltros={quitar} nuevo={() => abrirCert({ modo: 'nuevo' })} paginacion={pag} />}
        </Lista>
      </Apilado>
      <HostCert a={a} />
    </Pagina>
  );
}
