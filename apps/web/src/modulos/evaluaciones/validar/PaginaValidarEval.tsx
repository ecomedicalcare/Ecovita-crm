import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { ValidarEval } from '@ecovita/shared';
import { Icono } from '@/kit';
import { api, ErrorApi } from '@/lib/api';
import { urlLogoPublico } from '@/lib/archivos';
import { telonAbrir } from '@/lib/telon';
import '../../certificados/validar/validar.css';

/**
 * Validación pública del QR de la evaluación médica (evaluacion-3; no existe en el CRM PHP), sin sesión y con la misma piel
 * que la de Certificados: confirma que el documento es auténtico, su estado y vigencia, el paciente en parcial, la empresa
 * y la aptitud. Nunca muestra datos clínicos ni ofrece el PDF (el expediente es confidencial).
 */
const I = ({ n }: { n: string }) => <Icono n={n} className="vc-i" />;
const EST = {
  vigente: ['ok', 'shield-check', 'Evaluación válida', 'Es auténtica, está firmada por el médico y se encuentra vigente.'],
  vencida: ['warn', 'timer-off', 'Evaluación vencida', 'Es auténtica, pero superó su período de vigencia.'],
  anulada: ['danger', 'ban', 'Evaluación anulada', 'Fue invalidada por el centro médico y no tiene valor.'],
  sin_firmar: ['warn', 'pen-off', 'Evaluación sin firmar', 'Se reabrió para corregirla y todavía no se ha vuelto a firmar.'],
} as const;
const TONO: Record<string, string> = { apto: 'ok', apto_restricciones: 'warn', pendiente: 'info', no_apto: 'danger' };

export default function PaginaValidarEval() {
  const [sp] = useSearchParams(), token = sp.get('token') ?? '';
  const [e, setE] = useState<ValidarEval | null>(null);
  const [err, setErr] = useState<{ msg: string; bloqueado: boolean } | null>(null);
  useEffect(() => { void telonAbrir('.vc-head'); }, []);
  useEffect(() => {
    setE(null); setErr(null);
    api<ValidarEval>(`/api/publico/evaluacion?token=${encodeURIComponent(token)}`, { cache: 'no-store' }).then(setE)
      .catch((x) => setErr({ msg: x instanceof ErrorApi ? x.message : 'No se pudo verificar la evaluación.', bloqueado: x instanceof ErrorApi && x.status === 429 }));
  }, [token]);
  useEffect(() => { document.title = `Validación de evaluación médica — ${e?.centro.nombre ?? 'Ecomedicc'}`; }, [e]);
  const ce = e?.centro, logo = ce?.logo ? urlLogoPublico(ce.logo) : null, [tono, ico, t, s] = EST[e?.estado ?? 'anulada'];
  return (
    <div className="vc-raiz">
      <main className="vc-wrap">
        <header className="vc-card vc-head">
          {logo && <img src={logo} alt={ce?.nombre} className="vc-head__logo" />}
          <div className="vc-head__name">{ce?.nombre ?? 'Ecomedicc'}</div>
          <div className="vc-head__sub">Sistema de verificación de evaluaciones médicas</div>
          {ce && <div className="vc-head__meta">{ce.rnc && <span>RNC {ce.rnc}</span>}{ce.telefono && <span><I n="phone" /> {ce.telefono}</span>}
            {ce.whatsapp && <span><I n="message-circle" /> {ce.whatsapp}</span>}{ce.direccion && <span><I n="map-pin" /> {ce.direccion}</span>}</div>}
        </header>
        {err ? <section className="vc-card" role="alert"><div className="vc-error"><div className="vc-seal"><I n={err.bloqueado ? 'lock' : 'search-x'} /></div>
          <h1>{err.bloqueado ? 'Verificación en pausa' : 'No se pudo verificar la evaluación'}</h1><p>{err.msg}</p>
          <p style={{ marginTop: '.6rem' }}>Si crees que es un error, contacta al centro médico que la emitió.</p></div></section>
          : !e ? <section className="vc-card"><div className="vc-error"><div className="vc-seal"><I n="shield-check" /></div><p>Verificando…</p></div></section>
            : <article className="vc-card">
              <div className={`vc-estado vc-estado--${tono}`}><div className="vc-seal"><I n={ico} /></div>
                <div><div className="vc-estado__t">{t}</div><div className="vc-estado__s">{s}
                  {e.estado === 'vigente' && e.vence ? <><br />Vigente hasta el <b>{e.vence}</b>{e.dias_restantes != null ? ` (${e.dias_restantes} días)` : ''}.</> : e.estado === 'vencida' && e.vence ? <><br />Venció el <b>{e.vence}</b>.</> : null}</div></div></div>
              <div className="vc-id"><span className="vc-num">{e.codigo}</span><span className="vc-tag"><I n="stethoscope" /> Evaluación médica</span></div>
              <section className="vc-sec"><h2 className="vc-sec__t"><I n="user" /> Trabajador</h2>
                <dl className="vc-grid"><div><dt>Nombre</dt><dd>{e.paciente.nombre}</dd></div><div><dt>{e.paciente.doc_label}</dt><dd className="vc-code">{e.paciente.doc || '—'}</dd></div>
                  {e.empresa && <div><dt>Empresa</dt><dd>{e.empresa}</dd></div>}{e.puesto && <div><dt>Puesto</dt><dd>{e.puesto}</dd></div>}</dl></section>
              {e.aptitud && <section className="vc-sec"><h2 className="vc-sec__t"><I n="badge-check" /> Aptitud laboral</h2>
                <div className={`vc-aviso vc-aviso--${TONO[e.aptitud.valor] ?? 'info'}`}><I n="clipboard-check" /><div><b>{e.aptitud.texto}</b>
                  {e.aptitud.tipo && <><br />Restricción {e.aptitud.tipo}{e.aptitud.revision ? ` · revisión el ${e.aptitud.revision}` : ''}.</>}</div></div></section>}
              <section className="vc-sec"><h2 className="vc-sec__t"><I n="pen-line" /> Firma</h2>
                <dl className="vc-grid"><div><dt>Médico</dt><dd>{e.medico.nombre}</dd></div><div><dt>Especialidad</dt><dd>{e.medico.especialidad}</dd></div>
                  <div><dt>Exequátur</dt><dd className="vc-code">{e.medico.exequatur}</dd></div><div><dt>Fecha de la firma</dt><dd>{e.fecha || '—'}</dd></div></dl></section>
              <div className="vc-aviso vc-in"><I n="lock" /><div>Por privacidad, esta página solo confirma el documento. El expediente médico es confidencial y no se publica.</div></div>
            </article>}
        <footer className="vc-foot"><p>Verificación provista por <strong>{ce?.nombre ?? 'Ecomedicc'}</strong> · Sistema de Gestión Médica — República Dominicana</p>
          {ce?.telefono && <p>Para consultas sobre esta evaluación contacta directamente al centro médico: {ce.telefono}</p>}</footer>
      </main>
    </div>
  );
}
