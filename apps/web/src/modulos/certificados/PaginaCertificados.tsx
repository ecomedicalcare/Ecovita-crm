import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Boton, BotonEnlace, BotonIcono, Icono, Paginacion, PestanasGoo, abrirMenu, nf, toast, EstadoCarga } from '@/kit';
import { descargarArchivo } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { enviarLote, papeleraCert } from './acciones';
import { abrirCert, abrirDashboard, abrirZip } from './eventos';
import { HostCert } from './Host';
import { useAccCert, useOpcEstado } from './useAcc';
import { Pulso } from './Pulso';
import { TablaCert } from './Tabla';
import { FILTROS_APOSTILLA } from '@ecovita/shared';
import { LISTA_TIPOS, PESTANAS, TIPOS, dr } from './util';
import './certificados.css';

/**
 * Certificados médicos (certificados.php · modo lista): pulso, pestañas por estado con conteo, filtros que se aplican solos
 * (búsqueda con «/» a los 650 ms), selección con acciones masivas, tabla con anillo de vigencia y menús ⋮ como el CRM.
 */
const CLAVES = ['q', 'tipo', 'estado', 'medico', 'empresa', 'paciente', 'desde', 'hasta', 'fecha', 'apostilla'] as const;
export default function PaginaCertificados() {
  const [sp, setSp] = useSearchParams();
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
  useEffect(() => { // «/» enfoca la búsqueda (como el CRM)
    const k = (e: KeyboardEvent) => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement as HTMLElement)?.tagName ?? '') && !document.querySelector('.swal2-container, .ck-modal')) { e.preventDefault(); const i = document.getElementById('cxBuscar') as HTMLInputElement | null; i?.focus(); i?.select(); } };
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  }, []);
  useEffect(() => { // Enlaces directos: ?nuevo=1&pid=…, ?editar=id, ?renovar=id (Historia clínica, ficha del paciente)
    if (!a) return;
    const nuevo = sp.get('nuevo'), ed = Number(sp.get('editar')), re = Number(sp.get('renovar'));
    if (!nuevo && !ed && !re) return;
    if (nuevo && a.op.perm.crear) abrirCert({ modo: 'nuevo', pid: Number(sp.get('pid')) || null });
    else if (ed) abrirCert({ modo: 'editar', id: ed });
    else if (re) abrirCert({ modo: 'renovar', id: re, numero: '' });
    ['nuevo', 'pid', 'editar', 'renovar'].forEach((k) => sp.delete(k)); setSp(sp, { replace: true });
  }, [a]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!a && oe.error) return <div className="ck-page"><EstadoCarga q={oe} titulo="No se pudo abrir Certificados" /></div>;
  if (!a) return <div className="ck-page"><div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div></div>;
  const { op } = a, d = lista.datos, p = op.perm;
  const hayFiltro = CLAVES.some((k) => !!f[k]);
  const csv = () => void descargarArchivo(api.urlCsv(f), `certificados_${new Date().toISOString().slice(0, 10)}.csv`).catch((e: Error) => toast('error', e.message));
  const borrarPagina = () => { const ids = d?.items.map((c) => c.id) ?? []; if (!ids.length) return toast('info', 'No hay certificados para eliminar.'); void papeleraCert(ids, '', true); };
  return (
    <div className="ck-page ck-apilado cx-page">
      <header className="ck-header">
        <div><h1 className="ck-title"><span className="ck-title__ico"><Icono n="scroll-text" /></span> Certificados médicos</h1>
          <p className="ck-sub">Emisión, envío y validación por QR de certificados escolares, laborales, de viaje, aptitud física y buena salud.</p></div>
        <div className="ck-actions">
          {p.editar && <BotonEnlace href="/certificados/plantillas" variante="ghost" icono="layout-template">Plantillas</BotonEnlace>}
          {p.crear && <Boton variante="primary" icono="plus" onClick={() => abrirCert({ modo: 'nuevo' })}>Nuevo certificado</Boton>}
          <BotonIcono icono="ellipsis-vertical" etiqueta="Más opciones" onClick={(e) => abrirMenu(e.currentTarget, [
            { ico: 'chart-column', txt: 'Dashboard', fn: abrirDashboard },
            { ico: 'sheet', txt: 'Exportar CSV del filtro', fn: csv },
            { ico: 'package', txt: 'Descarga masiva ZIP…', fn: () => abrirZip(null) },
            p.editar && { ico: 'layout-template', txt: 'Plantillas de texto', href: '/certificados/plantillas' },
            p.eliminar && '-',
            p.eliminar && { ico: 'trash-2', txt: 'Eliminar los de esta página…', danger: true, fn: borrarPagina }])} />
        </div>
      </header>
      <section className="ck-sec">
        <div className="ck-sec__head"><span className="ck-sec__ico"><Icono n="activity" /></span><h2>Pulso de certificados</h2></div>
        <Pulso d={pul} filtrar={(c) => poner(c)} />
      </section>
      <PestanasGoo className="cx-tabs" etiqueta="Estado" activa={f.estado || 'todos'} onCambiar={(v) => poner({ estado: v === 'todos' ? '' : v })}
        pestanas={PESTANAS.map((t) => ({ ...t, contador: d?.tabs[t.valor] || undefined }))} />
      <section className="ck-apilado">
        <div className="ck-card ck-filters cx-filters" role="search">
          <div className="ck-search"><Icono n="search" /><input id="cxBuscar" type="search" className="ck-input" value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Paciente, cédula o N.º de certificado…" autoComplete="off" aria-label="Buscar" /><span className="ck-kbd">/</span></div>
          <div className="ck-filters__more">
            <select className="ck-select" value={f.tipo} onChange={(e) => poner({ tipo: e.target.value })} aria-label="Tipo"><option value="">Todos los tipos</option>
              {LISTA_TIPOS.map((k) => <option key={k} value={k}>{TIPOS[k].corto}</option>)}</select>
            <select className="ck-select" value={f.medico || ''} onChange={(e) => poner({ medico: Number(e.target.value) || 0 })} aria-label="Médico"><option value="">Todos los médicos</option>
              {op.medicos.map((m) => <option key={m.id} value={m.id}>{`${dr(m.sexo)} ${m.nombre} ${m.apellido}`}</option>)}</select>
            {op.empresas.length > 0 && <select className="ck-select" value={f.empresa || ''} onChange={(e) => poner({ empresa: Number(e.target.value) || 0 })} aria-label="Empresa">
              <option value="">Todas las empresas</option>{op.empresas.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>}
            <select className="ck-select" value={f.apostilla} onChange={(e) => poner({ apostilla: e.target.value })} aria-label="Apostilla">
              {FILTROS_APOSTILLA.map(([v, l]) => <option key={v} value={v}>{v ? l : 'Con o sin apostilla'}</option>)}</select>
            <label className="cx-date"><span>Desde</span><input type="date" className="ck-input ck-date" value={f.desde} onChange={(e) => poner({ desde: e.target.value })} /></label>
            <label className="cx-date"><span>Hasta</span><input type="date" className="ck-input ck-date" value={f.hasta} onChange={(e) => poner({ hasta: e.target.value })} /></label>
            <label className="cx-date"><span>Día exacto</span><input type="date" className="ck-input ck-date" value={f.fecha} onChange={(e) => poner({ fecha: e.target.value })} /></label>
            {hayFiltro && <BotonIcono icono="filter-x" etiqueta="Quitar filtros" onClick={quitar} />}
          </div>
        </div>
        <div className="ck-card ck-lista cx-lista">
          <div className="ck-lista__tools">
            <div>
              {sel.length > 0 ? <div className="ck-bulk">
                <span className="ck-bulk__count">{sel.length} seleccionado(s)</span>
                <Boton variante="soft" tamano="sm" icono="download" onClick={() => abrirZip(sel)}>PDF (ZIP)</Boton>
                <Boton variante="soft" tamano="sm" icono="mail" onClick={() => void enviarLote(sel, 'correo')}>Correo</Boton>
                <Boton variante="soft" tamano="sm" icono="message-circle" onClick={() => void enviarLote(sel, 'whatsapp')}>WhatsApp</Boton>
                {p.eliminar && <Boton variante="danger" tamano="sm" icono="trash-2" onClick={() => void papeleraCert(sel).then((ok) => ok && setSel([]))}>Eliminar</Boton>}
                <BotonIcono icono="x" etiqueta="Quitar selección" onClick={() => setSel([])} />
              </div> : <span className="ck-count cx-hint">Marca certificados para enviarlos o descargarlos juntos</span>}
            </div>
            <div className="ck-lista__der">
              {lista.actualizando && <span className="cx-vivo" aria-label="Actualizando" />}
              <span className="ck-count"><b>{nf(d?.total ?? 0)}</b> certificado(s)</span>
              <Boton variante="ghost" tamano="sm" icono="package" onClick={() => abrirZip(null)}>ZIP</Boton>
            </div>
          </div>
          {!d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
            : <TablaCert d={d} sel={sel} setSel={setSel} a={a} hayFiltro={hayFiltro} quitarFiltros={quitar} nuevo={() => abrirCert({ modo: 'nuevo' })} />}
          {d && d.total > 0 && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={d.desde_n} hasta={d.hasta_n} onIr={(n) => poner({ p: n > 1 ? n : '' })} />}
        </div>
      </section>
      <HostCert a={a} />
    </div>
  );
}
