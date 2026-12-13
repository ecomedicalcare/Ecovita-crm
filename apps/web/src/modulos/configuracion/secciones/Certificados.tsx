import { Icono, Interruptor, nf, Deslizable } from '@/kit';
import { Fila, Tarjeta, srcImg } from '../empresa/piezas';
import { Numeracion, Vigencia, numeroCert } from './CertNumero';
import { MarcoSeccion, useSeccion, type Seccion } from './useSeccion';
import './certificados.css';

/**
 * Documentos clínicos › Certificados = pestaña «certificados» del CRM (RONDA 45, la vista que le gusta a Carlos): pulso
 * (próximo número, este año, escudo de autenticidad), índice, Numeración, Vigencia, Autenticidad, Textos y la hoja del
 * certificado en vivo. Las mismas claves cert_* que leen el módulo Certificados, su PDF y la validación por QR.
 */
const AUTH: [string, string, string, string][] = [
  ['cert_pdf_sello', 'stamp', 'Sello de la clínica', 'El sello oficial de la clínica en el PDF'],
  ['cert_pdf_firma_medico', 'pen-line', 'Firma del médico', 'La imagen de la firma, si el médico la cargó'],
  ['cert_pdf_sello_medico', 'badge-check', 'Sello del médico', 'El sello personal, si el médico lo cargó'],
  ['cert_pdf_qr_verificacion', 'qr-code', 'QR de verificación', 'Quien lo escanee confirma que el certificado es auténtico'],
  ['cert_validar_firma_sello', 'scan-eye', 'Firma y sello al validar', 'La página pública del QR muestra firma y sello si está vigente. Quien tenga el enlace los verá.'],
  ['cert_requiere_evaluacion', 'clipboard-check', 'Exigir evaluación médica', 'Al emitir avisa si el paciente no tiene una evaluación finalizada'],
];

function Hoja({ s }: { s: Seccion }) {
  const x = numeroCert(s), e = s.d!.extra as Record<string, string | null>, on = (k: string) => s.b<boolean>(k);
  const d = new Date(); d.setDate(d.getDate() + s.b<number>('cert_vigencia_default_dias'));
  const legal = on('cert_pdf_texto_legal') && s.b<string>('cert_texto_legal').trim();
  return (
    <aside className="cfg-ct-hoja-wrap" aria-label="Vista previa del certificado">
      <div className="cfg-prev__t"><Icono n="eye" /> Así se ve <small>· datos de ejemplo</small></div>
      <div className="cfg-ct-hoja">
        <header className="cfg-ct-hoja__enc"><span className="cfg-ct-hoja__logo">{e.logo ? <img src={srcImg(e.logo)!} alt="" /> : <Icono n="plus" />}</span>
          <span><b>{e.clinica}</b><small>RNC {e.rnc} · Tel. {e.telefono}</small></span></header>
        <div className="cfg-ct-hoja__num cfg-mono">{x.num(x.n)}</div>
        <h4>CERTIFICADO MÉDICO</h4>
        <p>Quien suscribe, <b>Dra. Ana Pérez</b>, certifica que <b>Juan Ejemplo Rosario</b>, de 34 años, portador de la cédula <b>001-0000000-0</b>, fue evaluado médicamente
          en esta consulta y se encuentra en buen estado de salud.</p>
        {legal && <p className="cfg-ct-hoja__legal">{legal}</p>}
        <div className="cfg-ct-hoja__pie">
          <div className={`cfg-ct-hoja__firma${on('cert_pdf_firma_medico') ? '' : ' is-off'}`}><svg viewBox="0 0 120 30" aria-hidden="true"><path d="M4 22c10-14 16-16 18-8s-4 12 2 6 10-14 14-10-2 12 6 6 8-8 12-4 4 6 12 2 10-6 16-4 12 2 18 0" fill="none" stroke="#1e3a8a" strokeWidth="1.6" strokeLinecap="round" /></svg><small>Dra. Ana Pérez</small></div>
          <div className={`cfg-ct-hoja__sellomed${on('cert_pdf_sello_medico') ? '' : ' is-off'}`}><span>DRA. ANA PÉREZ<br />EXEQ. 000-00</span></div>
          <div className={`cfg-ct-hoja__sello${on('cert_pdf_sello') ? '' : ' is-off'}`}><span>{String(e.clinica ?? '').toUpperCase().slice(0, 14)}</span></div>
          <div className={`cfg-ct-hoja__qr${on('cert_pdf_qr_verificacion') ? '' : ' is-off'}`} aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} />)}</div>
        </div>
        <div className="cfg-ct-hoja__vig">Vigente hasta el {d.toLocaleDateString('es-DO', { day: '2-digit', month: '2-digit', year: 'numeric' })}</div>
        <footer className="cfg-ct-hoja__footer">{s.b<string>('cert_texto_pie').trim() || `${e.clinica} — ${e.direccion}`}</footer>
      </div>
      <p className="cfg-hint"><Icono n="info" /> La firma y los sellos salen solo si el médico o la clínica los cargaron.</p>
    </aside>
  );
}

export function Certificados() {
  const s = useSeccion('certificados');
  return (
    <MarcoSeccion s={s} titulo="configuración de Certificados">{() => {
      const x = numeroCert(s), e = s.d!.extra as Record<string, number>;
      const escudo = ['cert_pdf_sello', 'cert_pdf_firma_medico', 'cert_pdf_sello_medico', 'cert_pdf_qr_verificacion'].filter((k) => s.b<boolean>(k)).length;
      return <>
        <section className="cfg-hero" aria-label="De un vistazo">
          <div className="cfg-hero__main"><div><small>Próximo certificado</small><b className="cfg-mono">{x.num(x.n)}</b>
            <span>{x.mismo ? 'Así saldrá el siguiente que se emita' : `Con el formato nuevo la cuenta empieza en ${x.n}`}</span></div></div>
          <div><small>Este año</small><b>{nf(e.emitidos ?? 0)}</b><span>{nf(e.vigentes ?? 0)} vigentes{e.porVencer ? ` · ${nf(e.porVencer)} vencen en 15 días` : ''}</span></div>
          <div className="cfg-hero__perfil"><span className="cfg-anillo" style={{ ['--p' as string]: escudo * 25 }}><i>{escudo}/4</i></span>
            <div><small>Escudo de autenticidad</small><b>{escudo} de 4</b><span>{escudo === 4 ? 'protección completa' : escudo === 0 ? 'sin sellos, firmas ni QR' : 'sello, firmas y QR en el PDF'}</span></div></div>
        </section>
        <Deslizable como="nav" className="cfg-hor-nav" aria-label="Secciones de Certificados">
          <a href="#cfgCtNum"><Icono n="hash" /> Numeración</a><a href="#cfgCtVig"><Icono n="timer" /> Vigencia</a>
          <a href="#cfgCtAuth"><Icono n="shield-check" /> Autenticidad</a><a href="#cfgCtTxt"><Icono n="file-text" /> Textos</a>
        </Deslizable>
        <div className="cfg-ct-lay">
          <div className="ck-apilado">
            <Numeracion s={s} />
            <Vigencia s={s} />
            <Tarjeta id="cfgCtAuth" icono="shield-check" tinte="emerald" titulo="Autenticidad" desc="Lo que hace que el certificado sea difícil de falsificar. Mira cómo cambia la hoja.">
              <div className="cfg-ct-auth">{AUTH.map(([k, ico, t, d]) => (
                <label key={k} className={`cfg-ct-auth__item${s.b<boolean>(k) ? ' is-on' : ''}`}><span className="cfg-ct-auth__ico"><Icono n={ico} /></span>
                  <span className="cfg-ct-auth__t"><b>{t}</b><small>{d}</small></span>
                  <Interruptor checked={s.b<boolean>(k)} onChange={(ev) => s.poner(k, ev.target.checked)} aria-label={t} /></label>))}</div>
            </Tarjeta>
            <Tarjeta id="cfgCtTxt" icono="file-text" tinte="amber" titulo="Textos del certificado" desc="Solo para los certificados en español">
              <Fila titulo="Declaración legal" desc="Imprimirla en el PDF, en letra pequeña debajo del texto del certificado">
                <Interruptor checked={s.b<boolean>('cert_pdf_texto_legal')} onChange={(ev) => s.poner('cert_pdf_texto_legal', ev.target.checked)} aria-label="Imprimir la declaración legal" /></Fila>
              <label className="ck-field"><textarea className="ck-textarea" rows={3} maxLength={1000} value={s.b<string>('cert_texto_legal')} onChange={(ev) => s.poner('cert_texto_legal', ev.target.value)} aria-label="Declaración legal" />
                <small className="cfg-hint">{s.b<string>('cert_texto_legal').length}/1000</small></label>
              <label className="ck-field"><span className="ck-lbl">Pie de página</span>
                <textarea className="ck-textarea" rows={2} maxLength={500} placeholder="Vacío: el de siempre (nombre y dirección de la clínica)" value={s.b<string>('cert_texto_pie')} onChange={(ev) => s.poner('cert_texto_pie', ev.target.value)} />
                <small className="cfg-hint">{s.b<string>('cert_texto_pie').length}/500 · Vacío: el de siempre (nombre y dirección de la clínica)</small></label>
            </Tarjeta>
            <p className="cfg-hp-nota"><Icono n="info" /> <span>En Ecognia el PDF del certificado se arma en el navegador con un solo motor: la opción «Motor PDF» (mPDF / TCPDF) del CRM ya no hace falta.
              La clave de Google Translate se configura en Inteligencia (en espera); mientras tanto sigue la del CRM.</span></p>
          </div>
          <Hoja s={s} />
        </div>
      </>;
    }}</MarcoSeccion>
  );
}
