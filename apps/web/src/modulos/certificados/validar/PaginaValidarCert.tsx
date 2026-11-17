import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import qrcode from 'qrcode-generator';
import type { PdfCert } from '@ecovita/shared';
import { Icono } from '@/kit';
import { api, ErrorApi } from '@/lib/api';
import { urlCrm } from '@/lib/crm';
import { telonAbrir } from '@/lib/telon';
import { documentoCert, urlValidarCert } from '../pdf/hoja';
import { dmy } from '../util';
import { Tarjeta } from './Tarjeta';
import type { CentroVal, ValCert } from './tipos';
import './validar.css';

/**
 * Validación pública del certificado (validar-certificado.php) por QR (?token=) o código corto (?codigo=), sin sesión:
 * estado, datos parciales, ver / descargar / compartir mientras esté vigente, QR, código corto y la comprobación del
 * hash SHA-256 del PDF hecha en el navegador (el archivo no se sube).
 */
const I = ({ n }: { n: string }) => <Icono n={n} className="vc-i" />;
const B = '/api/publico/certificado';

export default function PaginaValidarCert() {
  const [sp, setSp] = useSearchParams();
  const token = sp.get('token') ?? '', codigo = sp.get('codigo') ?? '';
  const [c, setC] = useState<ValCert | null>(null);
  const [centro, setCentro] = useState<CentroVal | null>(null);
  const [err, setErr] = useState<{ msg: string; bloqueado: boolean } | null>(null);
  const [cod, setCod] = useState(codigo);
  useEffect(() => { void telonAbrir('.vc-head'); void api<CentroVal>(`${B}?centro=1`).then(setCentro).catch(() => undefined); }, []);
  useEffect(() => {
    setC(null); setErr(null);
    api<ValCert>(`${B}?${token ? `token=${encodeURIComponent(token)}` : `codigo=${encodeURIComponent(codigo)}`}`, { cache: 'no-store' }).then(setC)
      .catch((e) => setErr({ msg: e instanceof ErrorApi ? e.message : 'No se pudo verificar el certificado.', bloqueado: e instanceof ErrorApi && e.status === 429 }));
  }, [token, codigo]);
  useEffect(() => { document.title = `Validación de Certificado Médico — ${centro?.nombre ?? 'Ecomedicc'}`; }, [centro]);
  const pdf = () => api<PdfCert>(`${B}?token=${encodeURIComponent(c!.token)}&pdf=1`, { cache: 'no-store' });
  const ver = async (imprimir: boolean) => {
    const w = window.open('', '_blank'); if (!w) return;
    try { const d = await pdf(); w.document.open(); w.document.write(documentoCert([d]).replace('</body>', imprimir ? '<script>addEventListener("load",()=>setTimeout(()=>print(),400))</script></body>' : '</body>')); w.document.close(); }
    catch { w.close(); }
  };
  useEffect(() => { if (c?.estado === 'activo' && sp.get('descargar') === '1') void pdf().then((d) => { document.open(); document.write(documentoCert([d])); document.close(); }).catch(() => undefined); }, [c]); // eslint-disable-line react-hooks/exhaustive-deps
  const url = c ? urlValidarCert(c.token) : '';
  const qr = useMemo(() => { if (!url) return ''; const q = qrcode(0, 'H'); q.addData(url); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }).replace(/fill="#000000"/g, 'fill="#1e293b"'); }, [url]);
  const ce = c?.centro ?? centro, logo = ce?.logo ? urlCrm(ce.logo) : null;
  const ahora = new Date(), dos = (n: number) => String(n).padStart(2, '0');
  return (
    <div className="vc-raiz">
      <main className="vc-wrap">
        <header className="vc-card vc-head">
          {logo && <img src={logo} alt={ce?.nombre} className="vc-head__logo" />}
          <div className="vc-head__name">{ce?.nombre ?? 'Ecomedicc'}</div>
          <div className="vc-head__sub">Sistema de verificación de certificados médicos</div>
          <div className="vc-head__meta">
            {ce?.rnc && <span>RNC {ce.rnc}</span>}{ce?.telefono && <span><I n="phone" /> {ce.telefono}</span>}
            {ce?.whatsapp && <span><I n="message-circle" /> {ce.whatsapp}</span>}{ce?.direccion && <span><I n="map-pin" /> {ce.direccion}</span>}
          </div>
        </header>
        {err ? <section className="vc-card" role="alert">
          <div className="vc-error"><div className="vc-seal"><I n={err.bloqueado ? 'lock' : 'search-x'} /></div>
            <h1>{err.bloqueado ? 'Verificación en pausa' : 'No se pudo verificar el certificado'}</h1><p>{err.msg}</p>
            <p style={{ marginTop: '.6rem' }}>Si crees que es un error, contacta al centro médico que emitió el certificado.</p></div>
          {!err.bloqueado && <form className="vc-form" onSubmit={(e) => { e.preventDefault(); setSp({ codigo: cod.trim().toUpperCase() }); }}>
            <label htmlFor="val-codigo-input"><I n="keyboard" /> ¿Tienes el código corto del certificado?</label>
            <div><input id="val-codigo-input" maxLength={8} placeholder="A3F7K9M" value={cod} onChange={(e) => setCod(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} required pattern="[A-Za-z0-9]{6,8}" />
              <button type="submit" className="vc-btn vc-btn--pri">Verificar</button></div>
          </form>}
        </section> : !c ? <section className="vc-card"><div className="vc-error"><div className="vc-seal"><I n="shield-check" /></div><p>Verificando…</p></div></section> : <>
          <Tarjeta c={c} />
          {c.estado === 'activo' ? <div className="vc-acts">
            <button type="button" className="vc-btn vc-btn--pri" onClick={() => void ver(false)}><I n="eye" /> Ver certificado</button>
            <button type="button" className="vc-btn" onClick={() => void ver(true)}><I n="download" /> Descargar PDF</button>
            <a className="vc-btn vc-btn--wa" href={`https://wa.me/?text=${encodeURIComponent(`Certificado médico ${c.numero} — verifícalo aquí: ${url}`)}`} target="_blank" rel="noopener noreferrer"><I n="message-circle" /> Compartir por WhatsApp</a>
            {c.fecha_vencimiento && <p className="vc-hint">Disponible hasta el {dmy(c.fecha_vencimiento)}</p>}
          </div> : c.estado === 'vencido' && <div className="vc-aviso" role="status"><I n="lock" /><div>La descarga pública de este certificado está deshabilitada porque superó su vigencia.</div></div>}
          {c.estado === 'activo' && <section className="vc-card">
            <div className="vc-tools">
              <div className="vc-qr" aria-label="QR de verificación" dangerouslySetInnerHTML={{ __html: qr }} />
              <div className="vc-tools__t"><h2 className="vc-sec__t" style={{ margin: 0 }}><I n="qr-code" /> QR de verificación</h2>
                {c.codigo_corto && <><small>Código corto (para copias sin QR):</small><span className="vc-short">{c.codigo_corto}</span></>}
                <span className="vc-url">{url}</span></div>
            </div>
            {c.hash && <Hash oficial={c.hash} />}
          </section>}
        </>}
        <footer className="vc-foot">
          <p>Verificado el {dos(ahora.getDate())}/{dos(ahora.getMonth() + 1)}/{ahora.getFullYear()} a las {dos(ahora.getHours() % 12 || 12)}:{dos(ahora.getMinutes())}:{dos(ahora.getSeconds())} {ahora.getHours() < 12 ? 'AM' : 'PM'}</p>
          <p>Verificación provista por <strong><a href="https://ecomedicc.do" target="_blank" rel="noopener noreferrer">{ce?.nombre ?? 'Ecomedicc'}</a></strong> · Sistema de Gestión Médica — República Dominicana</p>
          {ce?.telefono && <p>Para consultas sobre este certificado contacta directamente al centro médico: {ce.telefono}</p>}
        </footer>
      </main>
    </div>
  );
}

/** SHA-256 del PDF elegido, calculado en el navegador (crypto.subtle) y comparado con el hash oficial. */
function Hash({ oficial }: { oficial: string }) {
  const [res, setRes] = useState<{ ok: boolean | null; t: string }>({ ok: null, t: '' });
  const [sobre, setSobre] = useState(false);
  const verificar = async (f: File | undefined) => {
    if (!f) return;
    setRes({ ok: null, t: 'Calculando…' });
    try {
      const hex = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await f.arrayBuffer()))).map((b) => b.toString(16).padStart(2, '0')).join('');
      const ok = hex === oficial.trim().toLowerCase();
      setRes({ ok, t: ok ? '✓ Coincide — este archivo no ha sido modificado.' : '✗ No coincide — este archivo es distinto al emitido originalmente.' });
    } catch { setRes({ ok: false, t: 'No se pudo calcular el hash en este navegador.' }); }
  };
  return (
    <div className="vc-hash">
      <h2 className="vc-sec__t" style={{ margin: 0 }}><I n="fingerprint" /> Integridad del PDF (SHA-256)</h2>
      <div className="vc-hash__v">{oficial}</div>
      <label className={`vc-drop${sobre ? ' is-over' : ''}`} htmlFor="val-verif-archivo"
        onDragEnter={(e) => { e.preventDefault(); setSobre(true); }} onDragOver={(e) => { e.preventDefault(); setSobre(true); }}
        onDragLeave={(e) => { e.preventDefault(); setSobre(false); }} onDrop={(e) => { e.preventDefault(); setSobre(false); void verificar(e.dataTransfer.files[0]); }}>
        <input type="file" id="val-verif-archivo" accept="application/pdf" onChange={(e) => void verificar(e.target.files?.[0])} />
        <I n="file-text" /><span>¿Tienes el PDF? Selecciónalo o arrástralo aquí para confirmar que no fue alterado. Se procesa en tu navegador: <b>no se sube a ningún servidor</b>.</span>
      </label>
      <div className={`vc-res${res.ok === true ? ' is-ok' : res.ok === false ? ' is-bad' : ''}`} role="status" aria-live="polite">{res.t}</div>
    </div>
  );
}
