import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { AREAS_CFG, SECCIONES_HUB, rutaDeTabCrm } from '@ecovita/shared';
import { Boton, Icono, Vacio, confirmar, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { urlCrm } from '@/lib/crm';
import { tituloPestana } from '@/marco/marca';
import * as api from './api';
import './configuracion.css';

/**
 * Centro de configuración (aprobado por Carlos en el lienzo, 23-nov): buscador de ajustes, «Puesta a punto» de la
 * clínica, una tarjeta por área (en verde las secciones que conservan su vista del CRM; las áreas en espera, marcadas)
 * y los últimos cambios con «Deshacer». configuracion.php?tab=… del CRM llega aquí y se redirige a su sección.
 */
const MIGRADAS_CRM = ['hc', 'notaevolucion', 'indicaciones', 'certificados', 'evaluaciones', 'legales', 'pacs', 'items', 'inventario', 'especialidades', 'contabilidad'];
const sinTildes = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export default function PaginaCentro() {
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const { datos: c, error, recargar } = useConsulta(api.CLAVE_CENTRO, api.centro, { mantener: true });
  const [q, setQ] = useState('');
  useEffect(() => { document.title = tituloPestana('Configuración'); }, []);
  const resultados = useMemo(() => {
    const t = sinTildes(q.trim());
    if (t.length < 2) return [];
    return AREAS_CFG.flatMap((a) => a.secciones.map((s) => ({ a, s }))).filter(({ a, s }) => sinTildes(`${a.titulo} ${s.titulo} ${s.desc}`).includes(t)).slice(0, 8);
  }, [q]);
  const tab = sp.get('tab');
  if (tab) return <Navigate to={rutaDeTabCrm(tab)} replace />;

  const deshacer = async (id: number, desc: string) => {
    if (!(await confirmar({ title: '¿Deshacer este cambio?', html: `Se vuelven a poner los valores de antes de: <b>${desc.replace(/</g, '&lt;')}</b>.`, confirmButtonText: 'Deshacer' })).isConfirmed) return;
    try { toast('ok', (await api.deshacer(id)).mensaje); recargar(); } catch (e) { toast('error', (e as Error).message); }
  };
  const ir = (ruta: string) => (ruta.startsWith('crm:') ? window.open(urlCrm(`configuracion?tab=${ruta.slice(4)}`) ?? '', '_blank', 'noopener') : nav(ruta));
  const listos = c?.puesta.filter((p) => p.ok).length ?? 0, total = c?.puesta.length ?? 0;
  return (
    <div className="ck-page ck-apilado cfg-page cfg-centro" style={{ ['--cfg-tc' as string]: '#2563eb' }}>
      <header className="ck-header cfg-header">
        <span className="cfg-header__ico" aria-hidden="true"><Icono n="settings" /></span>
        <div><h1 className="ck-title">Configuraciones</h1><p className="ck-sub">6 áreas en vez de 19 pestañas · lo de comunicación vive en el Communication Hub</p></div>
        <div className="cfg-buscar">
          <label className="ck-search"><Icono n="search" /><input className="ck-input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Busca un ajuste: «sello», «logo», «horario»…" aria-label="Buscar un ajuste" /></label>
          {resultados.length > 0 && <ul className="cfg-buscar__res">{resultados.map(({ a, s }) => (
            <li key={a.clave + s.clave}><Link to={`/configuracion/${a.clave}?s=${s.clave}`} style={{ ['--tc' as string]: s.color }}><Icono n={s.icono} /><span><b>{s.titulo}</b><small>{a.titulo} · {s.desc}</small></span></Link></li>))}</ul>}
        </div>
      </header>
      {error && !c && <Vacio icono="triangle-alert" error titulo="No se pudo cargar" detalle={String(error)} />}
      {c && total > 0 && (
        <section className="ck-card cfg-puesta" aria-label="Puesta a punto">
          <span className="cfg-anillo cfg-anillo--g" style={{ ['--p' as string]: Math.round((listos / total) * 100) }}><i>{listos}/{total}</i></span>
          <div><b>Puesta a punto de la clínica</b><p className="cfg-hint">Lo que falta para que todo salga completo en PDF, correos y WhatsApp. Toca uno para ir a su ajuste.</p>
            <div className="cfg-puesta__chips">{c.puesta.map((p) => (
              <button key={p.clave} type="button" className={`cfg-chip-p${p.ok ? ' is-ok' : ' is-falta'}`} onClick={() => ir(p.ruta)}><Icono n={p.ok ? 'circle-check' : 'circle-alert'} /> {p.texto}</button>))}</div></div>
        </section>)}
      <div className="cfg-ley"><span><i className="is-crm" /> Vista igual a la del CRM</span><span><i /> Se unifica en una sola vista</span><span><i className="is-esp" /> En espera</span></div>
      <section className="cfg-areas" aria-label="Áreas">
        {AREAS_CFG.map((a) => (
          <Link key={a.clave} to={`/configuracion/${a.clave}`} className={`ck-card cfg-area${a.espera ? ' is-espera' : ''}`} style={{ ['--tc' as string]: a.color }}>
            <span className="cfg-area__ico"><Icono n={a.espera ? 'hourglass' : a.icono} /></span><b>{a.titulo}</b><small>{a.espera ? 'En espera: se define con su fase' : a.desc}</small>
            <span className="cfg-area__subs">{a.secciones.map((s) => <span key={s.clave} className={a.espera ? '' : MIGRADAS_CRM.includes(s.clave) ? 'is-crm' : ''}>{s.titulo}</span>)}</span>
          </Link>))}
        <a className="ck-card cfg-area is-hub" style={{ ['--tc' as string]: '#7c3aed' }} href={urlCrm('configuracion?tab=notificaciones') ?? undefined} target="_blank" rel="noopener">
          <span className="cfg-area__ico"><Icono n="message-circle" /></span><b>Communication Hub</b>
          <small>Notificaciones y Correo SMTP se mudan al Hub (menú Comunicación). Mientras se construye, se configuran en el CRM.</small>
          <span className="cfg-area__subs">{SECCIONES_HUB.map((s) => <span key={s.clave}>{s.titulo}</span>)}</span>
        </a>
        <div className="ck-card cfg-cambios">
          <b>Últimos cambios</b>
          {!c ? <span className="cfg-hint">Cargando…</span> : c.cambios.length === 0 ? <span className="cfg-hint">Todavía no hay cambios guardados desde Ecognia.</span>
            : c.cambios.map((x) => (
              <div key={x.id} className="cfg-cambio-f"><span>{x.descripcion}<small>{`${x.fecha.slice(8, 10)}/${x.fecha.slice(5, 7)} · ${x.fecha.slice(11)}`} · {x.por || '—'}</small></span>
                {x.deshacer && <Boton variante="ghost" tamano="sm" icono="undo-2" onClick={() => void deshacer(x.id, x.descripcion)}>Deshacer</Boton>}</div>))}
        </div>
      </section>
    </div>
  );
}
