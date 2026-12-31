import { CampoArea, Deslizable, Icono, Interruptor, nf } from '@/kit';
import { cn } from '@/lib/utils';
import { Fila, Tarjeta, srcImg } from '../empresa/piezas';
import { Numeracion, Vigencia, numeroCert } from './CertNumero';
import { MarcoSeccion, useSeccion, type Seccion } from './useSeccion';
import { ANILLO, ANILLO_CENTRO, AYUDA, CELDA, CELDA_PRINCIPAL, CON_PREVIA, NAV_SECCIONES, NOTA_ICONO, PREVIA, SUBTITULO, VISTAZO } from '../clases';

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

/** Sello redondo de la hoja (el del médico en azul, el de la clínica en verde). */
const SELLO = 'grid size-14 flex-none -rotate-12 place-items-center rounded-full border-2 p-1 text-center text-ficha-xs leading-tight font-extrabold';
/** Lo que el certificado no lleva hoy se ve casi borrado, para que se note qué cambia al apagarlo. */
const apagado = (on: boolean) => cn('transition dur-panel', !on && 'opacity-15 grayscale');

function Hoja({ s }: { s: Seccion }) {
  const x = numeroCert(s), e = s.d!.extra as Record<string, string | null>, on = (k: string) => s.b<boolean>(k);
  const d = new Date(); d.setDate(d.getDate() + s.b<number>('cert_vigencia_default_dias'));
  const legal = on('cert_pdf_texto_legal') && s.b<string>('cert_texto_legal').trim();
  return (
    <aside className={PREVIA} aria-label="Vista previa del certificado">
      <h3 className={cn(SUBTITULO, 'flex items-center gap-2 [&_svg]:size-4')}><Icono n="eye" /> Así se ve <small className="font-medium tracking-normal normal-case">· datos de ejemplo</small></h3>
      <div className="relative flex flex-col gap-2 rounded-md border-4 border-double border-cert-borde bg-papel p-6 text-hoja leading-relaxed text-papel-texto shadow-hoja">
        <header className="flex items-center gap-2 border-b-2 border-cert pb-2"><span className="grid size-10 flex-none place-items-center overflow-hidden rounded-lg bg-cert-logo text-cert-logo-tinta [&_img]:max-h-full [&_img]:max-w-full [&_img]:object-contain">{e.logo ? <img src={srcImg(e.logo)!} alt="" /> : <Icono n="plus" />}</span>
          <span className="min-w-0"><b className="block text-xs text-papel-texto">{e.clinica}</b><small className="block text-papel-tenue">RNC {e.rnc} · Tel. {e.telefono}</small></span></header>
        <div className="text-right font-mono text-cert-tinta">{x.num(x.n)}</div>
        <h4 className="m-0 text-center text-xs font-bold tracking-widest text-papel-texto">CERTIFICADO MÉDICO</h4>
        <p className="m-0">Quien suscribe, <b>Dra. Ana Pérez</b>, certifica que <b>Juan Ejemplo Rosario</b>, de 34 años, portador de la cédula <b>001-0000000-0</b>, fue evaluado médicamente
          en esta consulta y se encuentra en buen estado de salud.</p>
        {legal && <p className="m-0 text-ficha-sm text-papel-tenue italic">{legal}</p>}
        <div className="mt-2 flex flex-wrap items-end justify-between gap-2">
          <div className={cn('flex w-24 flex-col items-center', apagado(on('cert_pdf_firma_medico')))}><svg viewBox="0 0 120 30" className="h-7 w-full text-ficha-tinta" aria-hidden="true"><path d="M4 22c10-14 16-16 18-8s-4 12 2 6 10-14 14-10-2 12 6 6 8-8 12-4 4 6 12 2 10-6 16-4 12 2 18 0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
            <small className="w-full border-t border-papel-linea text-center text-ficha-sm">Dra. Ana Pérez</small></div>
          <div className={cn(SELLO, 'border-cert-sello text-cert-sello', apagado(on('cert_pdf_sello_medico')))}><span>DRA. ANA PÉREZ<br />EXEQ. 000-00</span></div>
          <div className={cn(SELLO, 'border-cert text-cert', apagado(on('cert_pdf_sello')))}><span>{String(e.clinica ?? '').toUpperCase().slice(0, 14)}</span></div>
          <div className={cn('grid grid-cols-3 gap-1', apagado(on('cert_pdf_qr_verificacion')))} aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} className={cn('size-3 rounded-xs', i % 2 ? 'bg-papel-linea' : 'bg-papel-texto')} />)}</div>
        </div>
        <div className="text-center font-bold text-cert-tinta">Vigente hasta el {d.toLocaleDateString('es-DO', { day: '2-digit', month: '2-digit', year: 'numeric' })}</div>
        <footer className="border-t border-papel-linea pt-1 text-center text-ficha-sm text-papel-tenue">{s.b<string>('cert_texto_pie').trim() || `${e.clinica} — ${e.direccion}`}</footer>
      </div>
      <p className={cn(AYUDA, 'flex items-center gap-2')}><Icono n="info" /> La firma y los sellos salen solo si el médico o la clínica los cargaron.</p>
    </aside>
  );
}

export function Certificados() {
  const s = useSeccion('certificados');
  return (
    <MarcoSeccion s={s} titulo="certificados">{() => {
      const x = numeroCert(s), e = s.d!.extra as Record<string, number>;
      const escudo = ['cert_pdf_sello', 'cert_pdf_firma_medico', 'cert_pdf_sello_medico', 'cert_pdf_qr_verificacion'].filter((k) => s.b<boolean>(k)).length;
      return <>
        <section className={VISTAZO} aria-label="De un vistazo">
          <div className={CELDA_PRINCIPAL}><div><small>Próximo certificado</small><b className="font-mono">{x.num(x.n)}</b>
            <span>{x.mismo ? 'Así saldrá el siguiente que se emita' : `Con el formato nuevo la cuenta empieza en ${x.n}`}</span></div></div>
          <div className={CELDA}><small>Este año</small><b>{nf(e.emitidos ?? 0)}</b><span>{nf(e.vigentes ?? 0)} vigentes{e.porVencer ? ` · ${nf(e.porVencer)} vencen en 15 días` : ''}</span></div>
          <div className={cn(CELDA, 'flex-row items-center gap-4')}><span className={ANILLO} style={{ ['--p' as string]: escudo * 25 }} role="img" aria-label={`Escudo ${escudo} de 4`}><i className={ANILLO_CENTRO}>{escudo}/4</i></span>
            <div><small>Escudo de autenticidad</small><b>{escudo} de 4</b><span>{escudo === 4 ? 'protección completa' : escudo === 0 ? 'sin sellos, firmas ni QR' : 'sello, firmas y QR en el PDF'}</span></div></div>
        </section>
        <Deslizable como="nav" data-sin-diferir="" className={NAV_SECCIONES} aria-label="Secciones de Certificados">
          <a href="#cfgCtNum"><Icono n="hash" /> Numeración</a><a href="#cfgCtVig"><Icono n="timer" /> Vigencia</a>
          <a href="#cfgCtAuth"><Icono n="shield-check" /> Autenticidad</a><a href="#cfgCtTxt"><Icono n="file-text" /> Textos</a>
        </Deslizable>
        <div className={CON_PREVIA}>
          <div className="flex min-w-0 flex-col gap-6">
            <Numeracion s={s} />
            <Vigencia s={s} />
            <Tarjeta id="cfgCtAuth" icono="shield-check" tinte="emerald" titulo="Autenticidad" desc="Lo que hace que el certificado sea difícil de falsificar. Mira cómo cambia la hoja.">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{AUTH.map(([k, ico, t, d]) => { const si = s.b<boolean>(k); return (
                <label key={k} className={cn('flex min-w-0 cursor-pointer items-center gap-4 rounded-md border px-4 py-4', si ? 'border-ok/55 bg-ok/8' : 'border-border')}>
                  <span className={cn('grid size-8 flex-none place-items-center rounded-lg bg-muted [&_svg]:size-4', si ? 'text-ok-texto' : 'text-muted-foreground')}><Icono n={ico} /></span>
                  <span className="flex min-w-0 flex-1 flex-col"><b className="text-sm">{t}</b><small className="text-xs text-muted-foreground">{d}</small></span>
                  <Interruptor checked={si} onChange={(ev) => s.poner(k, ev.target.checked)} aria-label={t} /></label>); })}</div>
            </Tarjeta>
            <Tarjeta id="cfgCtTxt" icono="file-text" tinte="amber" titulo="Textos del certificado" desc="Solo para los certificados en español">
              <Fila titulo="Declaración legal" desc="Imprimirla en el PDF, en letra pequeña debajo del texto del certificado">
                <Interruptor checked={s.b<boolean>('cert_pdf_texto_legal')} onChange={(ev) => s.poner('cert_pdf_texto_legal', ev.target.checked)} aria-label="Imprimir la declaración legal" /></Fila>
              <CampoArea aria-label="Declaración legal" rows={3} maxLength={1000} value={s.b<string>('cert_texto_legal')} onChange={(ev) => s.poner('cert_texto_legal', ev.target.value)} />
              <CampoArea etiqueta="Pie de página" ayuda="Vacío: el de siempre (nombre y dirección de la clínica)" rows={2} maxLength={500} placeholder="Vacío: el de siempre (nombre y dirección de la clínica)" value={s.b<string>('cert_texto_pie')} onChange={(ev) => s.poner('cert_texto_pie', ev.target.value)} />
            </Tarjeta>
            <p className={NOTA_ICONO}><Icono n="info" /> <span>En Ecognia el PDF del certificado se arma en el navegador con un solo motor: la opción «Motor PDF» (mPDF / TCPDF) del CRM ya no hace falta.
              La clave de Google Translate se configura en Inteligencia (en espera); mientras tanto sigue la del CRM.</span></p>
          </div>
          <Hoja s={s} />
        </div>
      </>;
    }}</MarcoSeccion>
  );
}
