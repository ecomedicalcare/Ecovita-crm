import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MODALIDAD_PACS, type ModalidadPacs, type ValidarPacs } from '@ecovita/shared';
import { Icono } from '@/kit';
import { api, ErrorApi } from '@/lib/api';
import { telonAbrir } from '@/lib/telon';
import { urlLogoPublico } from '@/lib/archivos';
import { Imagenes } from './Imagenes';
import '../../certificados/validar/validar.css';
import './validar-pacs.css';

/**
 * Verificación pública del informe radiológico (verificar-pacs.php), sin sesión: sello de autenticidad, anillo de
 * vigencia, estudio, paciente (documento enmascarado), médico firmante (firma y sello si el centro lo permite), PDF del
 * informe e imágenes con su fecha de vencimiento y descarga en ZIP. Firmado y vigente es lo único que entrega archivos.
 */
const I = ({ n }: { n: string }) => <Icono n={n} className="vc-i" />;
const EST = {
  vigente: ['ok', 'shield-check', 'Informe verificado', 'Es auténtico, está firmado por el médico radiólogo y se encuentra vigente.'],
  vencido: ['warn', 'timer-off', 'Informe vencido', 'Es auténtico, pero superó su período de vigencia. Solicita un informe actualizado al centro.'],
  sin_firmar: ['warn', 'pen-off', 'Informe sin firmar', 'El informe está en redacción o corrección y todavía no es un documento final.'],
} as const;

function Anillo({ pct, dias }: { pct: number; dias: number | null }) {
  const r = 34, c = 2 * Math.PI * r;
  return <div className="vp-anillo" role="img" aria-label={`Vigencia restante: ${dias ?? 0} días`}>
    <svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r={r} className="vp-anillo__fondo" />
      <circle cx="40" cy="40" r={r} className="vp-anillo__v" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} /></svg>
    <span><b>{dias ?? 0}</b><small>días</small></span></div>;
}

export default function PaginaValidarPacs() {
  const [sp] = useSearchParams(), token = (sp.get('token') ?? '').trim().toLowerCase();
  const [v, setV] = useState<ValidarPacs | null>(null), [err, setErr] = useState<{ msg: string; bloqueado: boolean } | null>(null), [ocupado, setOcupado] = useState(''), [fallo, setFallo] = useState('');
  useEffect(() => { void telonAbrir('.vc-head'); }, []);
  useEffect(() => {
    setV(null); setErr(null);
    api<ValidarPacs>(`/api/publico/pacs?token=${encodeURIComponent(token)}`, { cache: 'no-store' }).then(setV)
      .catch((x) => setErr({ msg: x instanceof ErrorApi ? x.message : 'No se pudo verificar el informe.', bloqueado: x instanceof ErrorApi && x.status === 429 }));
  }, [token]);
  useEffect(() => { document.title = `Verificación de informe radiológico — ${v?.centro.nombre ?? 'Ecomedicc'}`; }, [v]);
  const ce = v?.centro, [tono, ico, t, s] = EST[v?.estado ?? 'sin_firmar'], vale = v?.estado === 'vigente';
  const pdf = async (bajar: boolean) => {
    const w = bajar ? null : window.open('', '_blank');
    if (!bajar && !w) { setErr({ msg: 'El navegador bloqueó la ventana. Permite las ventanas emergentes para este sitio.', bloqueado: false }); return; }
    w?.document.write('<p style="font:14px system-ui;padding:2rem;color:#475569">Preparando el informe…</p>');
    setOcupado(bajar ? 'bajar' : 'ver'); setFallo('');
    try { const m = await import('../pdf/publico'); await (bajar ? m.descargarPdfPublico(token) : m.verPdfPublico(w!, token)); }
    catch (x) { setFallo(x instanceof Error ? x.message : 'No se pudo preparar el PDF.'); } finally { setOcupado(''); }
  };
  return (
    <div className="vc-raiz">
      <main className="vc-wrap">
        <header className="vc-card vc-head">
          {ce?.logo && <img src={urlLogoPublico(ce.logo) ?? ''} alt={ce.nombre} className="vc-head__logo" />}
          <div className="vc-head__name">{ce?.nombre ?? 'Ecomedicc'}</div>
          <div className="vc-head__sub">{ce?.slogan || 'Sistema de verificación de informes radiológicos'}</div>
          {ce && <div className="vc-head__meta">{ce.rnc && <span>RNC {ce.rnc}</span>}{ce.telefono && <span><I n="phone" /> {ce.telefono}</span>}
            {ce.whatsapp && <span><I n="message-circle" /> {ce.whatsapp}</span>}{ce.direccion && <span><I n="map-pin" /> {ce.direccion}</span>}</div>}
        </header>
        {err ? <section className="vc-card" role="alert"><div className="vc-error"><div className="vc-seal"><I n={err.bloqueado ? 'lock' : 'search-x'} /></div>
          <h1>{err.bloqueado ? 'Verificación en pausa' : 'No se pudo verificar el informe'}</h1><p>{err.msg}</p>
          <p style={{ marginTop: '.6rem' }}>Si crees que es un error, contacta al centro médico que lo emitió.</p></div></section>
          : !v ? <section className="vc-card"><div className="vc-error"><div className="vc-seal"><I n="shield-check" /></div><p>Verificando…</p></div></section>
            : <article className="vc-card">
              <div className={`vc-estado vc-estado--${tono} vp-estado`}><div className="vc-seal"><I n={ico} /></div>
                <div><div className="vc-estado__t">{t}</div><div className="vc-estado__s">{s}
                  {v.vence && <><br />{vale ? 'Vigente hasta el' : 'Venció el'} <b>{v.vence}</b>.</>}</div></div>
                {vale && <Anillo pct={v.pct_vigencia} dias={v.dias_restantes} />}</div>
              <div className="vc-id"><span className="vc-num">{v.numero}</span><span className="vc-tag"><I n={MODALIDAD_PACS[v.modalidad as ModalidadPacs]?.ico ?? 'scan'} /> {MODALIDAD_PACS[v.modalidad as ModalidadPacs]?.l ?? v.modalidad}</span>
                {v.version > 1 && <span className="vc-tag vc-tag--soft">Versión {v.version}</span>}</div>
              <section className="vc-sec"><h2 className="vc-sec__t"><I n="scan-line" /> Estudio</h2>
                <dl className="vc-grid"><div><dt>Tipo de estudio</dt><dd>{v.tipo || '—'}</dd></div>{v.region && <div><dt>Región anatómica</dt><dd>{v.region}</dd></div>}
                  <div><dt>Solicitado</dt><dd>{v.solicitado || '—'}</dd></div><div><dt>Informado</dt><dd>{v.informado ?? '—'}</dd></div></dl></section>
              <section className="vc-sec"><h2 className="vc-sec__t"><I n="user" /> Paciente</h2>
                <dl className="vc-grid"><div><dt>Nombre</dt><dd>{v.paciente.nombre}</dd></div><div><dt>{v.paciente.doc_label}</dt><dd className="vc-code">{v.paciente.doc || '—'}</dd></div>
                  {v.paciente.edad != null && <div><dt>Edad</dt><dd>{v.paciente.edad} años</dd></div>}</dl></section>
              <section className="vc-sec"><h2 className="vc-sec__t"><I n="pen-line" /> Médico firmante</h2>
                <dl className="vc-grid"><div><dt>Médico</dt><dd>{v.medico.nombre}</dd></div><div><dt>Especialidad</dt><dd>{v.medico.especialidad}</dd></div>
                  <div><dt>Exequátur</dt><dd className="vc-code">{v.medico.exequatur}</dd></div><div><dt>Fecha de la firma</dt><dd>{v.firmado ?? '—'}</dd></div></dl>
                {(v.medico.firma || v.medico.sello) && <div className="vc-firmas">
                  {v.medico.firma && <figure><div className="vc-firmas__papel"><img src={v.medico.firma} alt="Firma del médico" /></div><figcaption>Firma</figcaption></figure>}
                  {v.medico.sello && <figure className="vc-sello"><div className="vc-firmas__papel"><img src={v.medico.sello} alt="Sello del médico" /></div><figcaption>Sello</figcaption></figure>}</div>}</section>
              {vale && <section className="vc-sec"><h2 className="vc-sec__t"><I n="file-text" /> Informe en PDF</h2>
                <div className="vc-acts"><button type="button" className="vc-btn vc-btn--pri" disabled={!!ocupado} onClick={() => void pdf(false)}><I n="eye" /> {ocupado === 'ver' ? 'Preparando…' : 'Ver informe'}</button>
                  <button type="button" className="vc-btn" disabled={!!ocupado} onClick={() => void pdf(true)}><I n="download" /> {ocupado === 'bajar' ? 'Preparando…' : 'Descargar PDF'}</button></div></section>}
              {fallo && <div className="vc-aviso vc-aviso--danger vc-in" role="alert"><I n="circle-x" /><div>{fallo}</div></div>}
              {vale && <Imagenes token={token} v={v} avisar={setFallo} />}
              <div className="vc-aviso vc-in"><I n="lock" /><div>Este enlace es personal: no lo compartas. Las imágenes y el PDF solo se entregan mientras el informe esté vigente.</div></div>
            </article>}
        <footer className="vc-foot"><p>Verificación provista por <strong>{ce?.nombre ?? 'Ecomedicc'}</strong> · Sistema de Gestión Médica — República Dominicana</p>
          {ce?.telefono && <p>Para consultas sobre este informe contacta directamente al centro médico: {ce.telefono}</p>}</footer>
      </main>
    </div>
  );
}
