import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { VerificacionDl } from '@ecovita/shared';
import { api } from '@/lib/api';
import { telonAbrir } from '@/lib/telon';
import './validar.css';

/**
 * Verificación pública del QR del PDF (documentos_legales_verificar.php), sin sesión: auténtico / anulado / revocado /
 * alterado / no encontrado, con solo las iniciales del paciente y los primeros 16 caracteres del SHA-256.
 */
const VISTA = {
  valido: ['#047857', '#ecfdf5', 'Documento auténtico', (c: string) => `La huella de verificación coincide con el registro de ${c}.`],
  anulado: ['#b91c1c', '#fef2f2', 'Documento ANULADO', () => 'El documento existe pero fue anulado; ya no tiene validez.'],
  revocado: ['#6d28d9', '#f5f3ff', 'Consentimiento REVOCADO', () => 'El documento es auténtico, pero el paciente retiró su consentimiento después de firmarlo.'],
  alterado: ['#b45309', '#fffbeb', 'No se pudo verificar', () => 'El código existe pero la huella NO coincide: el documento pudo ser modificado. Comuníquese con la clínica.'],
  invalido: ['#475569', '#f1f5f9', 'Código no encontrado', () => 'No existe un documento con ese código. Revise que el QR o el enlace estén completos.'],
} as const;
const fh = (f: string | null) => (f ? `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}${f.length > 11 ? ` ${f.slice(11, 16)}` : ''}` : '—');

export default function PaginaValidarDl() {
  const [sp] = useSearchParams();
  const [r, setR] = useState<VerificacionDl | null>(null), [err, setErr] = useState('');
  useEffect(() => {
    document.title = 'Verificación de documento';
    const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex,nofollow'; document.head.appendChild(m);
    void telonAbrir('.vl-card');
    api<VerificacionDl>(`/api/publico/medico-legal?c=${encodeURIComponent(sp.get('c') ?? '')}&h=${encodeURIComponent(sp.get('h') ?? '')}`)
      .then((x) => { setR(x); document.title = `Verificación de documento — ${x.clinica}`; }).catch((e: Error) => setErr(e.message));
    return () => m.remove();
  }, [sp]);
  if (!r) return <div className="vl-body"><main className="vl-card" aria-busy={!err}>{err ? <div className="vl-top" style={{ color: '#b45309', background: '#fffbeb' }}><h1>No se pudo verificar</h1><p>{err}</p></div>
    : <div className="vl-top vl-cargando"><span /><p>Verificando…</p></div>}</main></div>;
  const [col, bg, t, txt] = VISTA[r.resultado], d = r.doc;
  return (
    <div className="vl-body">
      <main className="vl-card">
        <div className="vl-top" style={{ color: col, background: bg }}>
          {r.resultado === 'valido'
            ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /><path d="m9 12 2 2 4-4" /></svg>
            : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><path d="m15 9-6 6" /><path d="m9 9 6 6" /></svg>}
          <h1>{t}</h1><p>{txt(r.clinica)}</p>
        </div>
        {d && ['valido', 'anulado', 'revocado'].includes(r.resultado) && <div className="vl-rows">
          <div className="vl-row"><span>Documento</span><b>{d.tipo}</b></div>
          <div className="vl-row"><span>Código</span><b>{d.codigo}</b></div>
          <div className="vl-row"><span>Paciente</span><b>{d.paciente}</b></div>
          {d.procedimiento && <div className="vl-row"><span>Procedimiento</span><b>{d.procedimiento}</b></div>}
          {d.medico && <div className="vl-row"><span>Médico</span><b>{d.medico}</b></div>}
          {d.representante && <div className="vl-row"><span>Firmó</span><b>Representante legal</b></div>}
          <div className="vl-row"><span>Fecha de firma</span><b>{fh(d.fecha)}</b></div>
          {r.resultado === 'revocado' && <div className="vl-row"><span>Revocado</span><b>{fh(d.revocado).slice(0, 10)}</b></div>}
          <div className="vl-row"><span>Estado</span><b>{d.estado}</b></div>
          {d.sha && <div className="vl-row"><span>Huella SHA-256</span><b className="vl-sha">{d.sha}…</b></div>}
        </div>}
        <div className="vl-foot">{r.clinica} · Verificación de documentos médico-legales</div>
      </main>
    </div>
  );
}
