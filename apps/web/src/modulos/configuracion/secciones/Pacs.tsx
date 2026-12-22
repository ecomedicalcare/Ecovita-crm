import { Link } from 'react-router-dom';
import { Boton, Icono, Interruptor, nf, toast, Deslizable } from '@/kit';
import { api } from '@/lib/api';
import { AjustesIa } from '../../pacs/retencion/AjustesIa';
import { Fila, Tarjeta } from '../empresa/piezas';
import { Rango } from './Legales';
import { PacsCorreo, PacsRetencion } from './PacsPartes';
import { PacsPuente } from './PacsPuente';
import { MarcoSeccion, useSeccion, type Seccion } from './useSeccion';
import './legales.css';
import './pacs.css';

/**
 * Servicios y operación › PACS = pestaña «pacs» del CRM (RONDA 34): de un vistazo, Flujo de trabajo, Vigencia, Correo al
 * paciente, Firma y sello, Retención (con la vista previa de lo que entraría hoy) y Plantillas. Son las claves pacs_* que
 * ya lee el PACS de Ecognia. El Asistente del informe (IA) queda aquí hasta que se defina el área Inteligencia.
 */
const MOD: [string, string, string][] = [['ECO', 'Ecografía', '#0891b2'], ['RX', 'Radiografía', '#7c3aed'], ['TAC', 'Tomografía', '#c2410c'], ['RMN', 'Resonancia', '#16a34a'], ['OTR', 'Otro', '#64748b']];
export const anios = (m: number) => (m % 12 === 0 ? `${m / 12} ${m === 12 ? 'año' : 'años'}` : `${m} meses`);
export const fechaLarga = (d: Date) => d.toLocaleDateString('es-DO', { day: 'numeric', month: 'long', year: 'numeric' });

function Flujo({ s }: { s: Seccion }) {
  const vista = s.b<string>('pacs_lista_vista'), probar = async () => {
    try { const r = await api<{ ok: boolean; msg: string }>('/api/pacs/probar_recordatorio', { method: 'POST', body: '{}' }); toast(r.ok ? 'ok' : 'warn', r.msg); } catch (e) { toast('error', (e as Error).message); }
  };
  return (
    <Tarjeta id="cfgPxFlujo" icono="list-checks" tinte="blue" titulo="Flujo de trabajo" desc="Cómo abre la lista de PACS y cuándo un estudio sin informe se considera atrasado">
      <span className="ck-lbl">La lista de PACS abre</span>
      <div className="cfg-px-opts" role="radiogroup" aria-label="Vista por defecto de la lista">
        {([['paciente', 'users-round', 'Por paciente', 'Cada paciente una sola vez, con su estudio más reciente y su historial. Recomendado.'],
          ['estudio', 'list', 'Por estudio', 'Una fila por estudio, como antes. Útil para trabajo masivo.']] as const).map(([v, ic, t, d]) => (
          <button key={v} type="button" role="radio" aria-checked={vista === v} className={`cfg-px-opt${vista === v ? ' is-on' : ''}`} onClick={() => s.poner('pacs_lista_vista', v)}>
            <span className={`cfg-px-opt__demo is-${v}`} aria-hidden="true">{v === 'paciente' ? <><i className="is-a" /><em><u /><u /><u /></em><i className="is-b" /><em><u /><u /></em></> : <><i className="is-a" /><i className="is-a" /><i className="is-b" /><i className="is-a" /></>}</span>
            <span className="cfg-px-opt__t"><b><Icono n={ic} /> {t}</b><small>{d}</small></span></button>))}
      </div>
      <small className="cfg-hint">Es la vista con que abre para todos. Cada persona puede cambiarla en la lista y PACS le recuerda su elección.</small>
      <span className="ck-lbl"><Icono n="bell" /> Un estudio sin informe firmado está atrasado a los</span>
      <Rango s={s} k="pacs_recordatorio_dias" min={1} max={30} paso={1} unidad="días" etiqueta="Días para considerarlo atrasado" />
      <Fila titulo="Correo-resumen diario de estudios atrasados" desc={<>Llega a <b>{(s.d!.extra.admin as string) || 'la dirección de Correo SMTP (sin configurar)'}</b>, urgentes primero</>}>
        <Interruptor checked={s.b<boolean>('pacs_recordatorio_activo')} onChange={(e) => s.poner('pacs_recordatorio_activo', e.target.checked)} aria-label="Correo-resumen diario" /></Fila>
      <div><Boton variante="soft" tamano="sm" icono="send" onClick={() => void probar()}>Enviar uno ahora (prueba)</Boton></div>
    </Tarjeta>
  );
}

function Vigencia({ s }: { s: Seccion }) {
  const m = s.b<number>('pacs_vigencia_meses'), otra = ![3, 6, 12, 24].includes(m), vence = new Date(), aviso = new Date();
  vence.setMonth(vence.getMonth() + m); aviso.setTime(vence.getTime() - 30 * 864e5);
  return (
    <Tarjeta id="cfgPxVig" icono="calendar-clock" tinte="emerald" titulo="Vigencia del informe firmado" desc="Hasta cuándo el informe se considera válido en la lista, en el PDF y en la página «Verificar PACS» del QR">
      <div className="cfg-px-chips" role="radiogroup" aria-label="Meses de vigencia">
        {[3, 6, 12, 24].map((x) => <button key={x} type="button" role="radio" aria-checked={m === x} className={`ck-chip${m === x ? ' is-active' : ''}`} onClick={() => s.poner('pacs_vigencia_meses', x)}>{x} meses</button>)}
        <button type="button" role="radio" aria-checked={otra} className={`ck-chip${otra ? ' is-active' : ''}`} onClick={() => !otra && s.poner('pacs_vigencia_meses', 9)}>Otra</button>
        {otra && <input type="number" className="ck-input cfg-px-chips__n" min={1} max={24} value={m} aria-label="Meses (1 a 24)" onChange={(e) => s.poner('pacs_vigencia_meses', Math.max(1, Math.min(24, Math.round(Number(e.target.value)) || 1)))} />}
      </div>
      <div className="cfg-px-vigline" aria-live="polite">
        <span><Icono n="signature" /><small>Se firma</small><b>hoy</b></span>
        <span className="cfg-px-vigline__bar"><i /><em>avisa el {aviso.toLocaleDateString('es-DO')}</em></span>
        <span><Icono n="alarm-clock" /><small>Vence</small><b>{fechaLarga(vence)}</b></span>
      </div>
      <small className="cfg-hint">La vigencia se cuenta desde la firma, así que el cambio aplica también a los informes ya firmados. Recomendado: 6 meses.</small>
    </Tarjeta>
  );
}

function FirmaSello({ s }: { s: Seccion }) {
  const t = s.b<string>('pacs_pdf_sello_tipo'), mm = s.b<number>('pacs_pdf_sello_mm'), firma = s.b<boolean>('pacs_pdf_firma'), tam = `${Math.round(((t === 'ambos' ? Math.min(32, mm) : mm) / 40) * 3.2 * 100) / 100}rem`;
  return (
    <Tarjeta id="cfgPxPdf" icono="stamp" tinte="violet" titulo="Firma y sello en el informe PDF" desc="Qué se imprime al pie del informe firmado y qué muestra la página del QR">
      <div className="cfg-split">
        <div className="ck-apilado">
          <Fila titulo="Mostrar la firma del médico" desc="La imagen de la firma cargada en su ficha de Médicos"><Interruptor checked={firma} onChange={(e) => s.poner('pacs_pdf_firma', e.target.checked)} aria-label="Firma del médico" /></Fila>
          <span className="ck-lbl">Sello</span>
          <select className="ck-select flex-none self-start" value={t} aria-label="Sello a mostrar" onChange={(e) => s.poner('pacs_pdf_sello_tipo', e.target.value)}>
            {[['medico', 'Médico'], ['clinico', 'Clínico'], ['ambos', 'Ambos'], ['ninguno', 'Ninguno']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <span className="ck-lbl"><Icono n="ruler" /> Tamaño del sello</span>
          <Rango s={s} k="pacs_pdf_sello_mm" min={15} max={60} paso={1} unidad="mm" etiqueta="Tamaño del sello" />
          <small className="cfg-hint">Recomendado: 40 mm. Con «Ambos» cada sello se limita a 32 mm para que quepan juntos.</small>
          <Fila titulo="Firma y sello en «Verificar PACS»" desc="La página que abre el QR los muestra cuando el informe está firmado y vigente. Quien tenga el enlace los verá.">
            <Interruptor checked={s.b<boolean>('pacs_verificar_firma_sello')} onChange={(e) => s.poner('pacs_verificar_firma_sello', e.target.checked)} aria-label="Firma y sello en Verificar PACS" /></Fila>
        </div>
        <figure className="cfg-px-hoja" aria-label="Vista previa del pie del informe" style={{ ['--sello' as string]: tam }}>
          <div className="cfg-px-hoja__txt"><i /><i /><i /><i className="is-c" /></div>
          <div className="cfg-px-hoja__pie">
            <span className={`cfg-px-hoja__firma${firma ? '' : ' is-off'}`}><svg viewBox="0 0 120 40" aria-hidden="true"><path d="M5 30 C 20 5, 30 35, 45 18 S 70 30, 80 12 S 105 28, 115 15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg><b>Dr. Médico Ejemplo</b><small>Radiólogo · Exeq. 000-00</small></span>
            <span className="cfg-px-hoja__sellos">{(t === 'medico' || t === 'ambos') && <i className="is-med">Sello<br />médico</i>}{(t === 'clinico' || t === 'ambos') && <i className="is-cli">Sello<br />clínico</i>}</span>
          </div>
          <figcaption>Hoja carta a escala</figcaption>
        </figure>
      </div>
    </Tarjeta>
  );
}

export function Pacs() {
  const s = useSeccion('pacs');
  return (
    <MarcoSeccion s={s} titulo="configuración PACS">{() => {
      const e = s.d!.extra as Record<string, number> & { plantillas: Record<string, number>; ultimo: { fecha: string; movidos: number } | null }, vig = s.b<number>('pacs_vigencia_meses');
      const on = s.b<boolean>('pacs_purga_activa'), pl = e.plantillas ?? {}, plTot = Object.values(pl).reduce((a, b) => a + b, 0);
      return <>
        <section className="cfg-hero" aria-label="De un vistazo">
          <div className="cfg-hero__main"><span className="cfg-hero__logo"><Icono n="monitor" /></span>
            <div><small>PACS Imágenes Médicas</small><b>{nf(e.est ?? 0)} estudios activos</b><span>de {nf(e.pac ?? 0)} paciente{e.pac === 1 ? '' : 's'} · {nf(e.pap ?? 0)} en la papelera</span></div></div>
          <div><small>Informes firmados vigentes</small><span className="cfg-hp-meter"><i style={{ width: `${e.firm ? Math.round(((e.vig ?? 0) / e.firm) * 100) : 0}%` }} /></span>
            <span><b>{nf(e.vig ?? 0)}</b> de {nf(e.firm ?? 0)} · vigencia de <b>{vig} {vig === 1 ? 'mes' : 'meses'}</b></span></div>
          <div className={on ? 'cfg-px-ret-on' : ''}><small>Retención automática</small><b><Icono n={on ? 'shield-check' : 'shield'} /> {on ? `Activa · ${anios(s.b<number>('pacs_purga_meses'))}` : 'Apagada'}</b>
            <span>{e.ultimo?.fecha ? `Última: ${new Date(e.ultimo.fecha).toLocaleString('es-DO')} · ${e.ultimo.movidos} a la papelera` : 'Todavía no se ha ejecutado'}</span></div>
        </section>
        <Deslizable como="nav" className="cfg-hor-nav" aria-label="Secciones de PACS">
          <a href="#cfgPxFlujo"><Icono n="list-checks" /> Flujo de trabajo</a><a href="#cfgPxVig"><Icono n="calendar-clock" /> Vigencia</a><a href="#cfgPxCorreo"><Icono n="mail" /> Correo al paciente</a>
          <a href="#cfgPxPdf"><Icono n="stamp" /> Firma y sello</a><a href="#cfgPxRet"><Icono n="archive" /> Retención</a><a href="#cfgPxPuente"><Icono n="server-cog" /> Equipos</a><a href="#cfgPxPlant"><Icono n="layout-template" /> Plantillas</a><a href="#cfgPxIa"><Icono n="sparkles" /> IA</a>
        </Deslizable>
        <Flujo s={s} />
        <Vigencia s={s} />
        <PacsCorreo s={s} />
        <FirmaSello s={s} />
        <PacsRetencion s={s} />
        <PacsPuente />
        <Tarjeta id="cfgPxPlant" icono="layout-template" tinte="indigo" titulo="Plantillas de informe" desc="Se crean, ordenan y clasifican en su propia página, con vista previa del PDF">
          <div className="cfg-px-plant">
            <div className="cfg-px-plant__n"><b>{nf(plTot)}</b><span>plantilla{plTot === 1 ? '' : 's'} activa{plTot === 1 ? '' : 's'}</span></div>
            <div className="cfg-px-plant__mods">{MOD.filter(([k]) => k !== 'OTR' || pl[k]).map(([k, l, c]) => (
              <span key={k} className={`cfg-px-plant__mod${pl[k] ? '' : ' is-cero'}`} style={{ ['--k' as string]: c }}><b>{k}</b>{pl[k] ?? 0}<small>{l}</small></span>))}</div>
            <Link className="ck-btn ck-btn--primary" to="/pacs/plantillas"><Icono n="layout-template" /> Abrir Plantillas de informe</Link>
          </div>
        </Tarjeta>
        <Tarjeta id="cfgPxIa" icono="sparkles" tinte="violet" titulo="Asistente del informe (IA)" desc="Encendido y límite diario. El proveedor y las claves irán al área Inteligencia cuando se defina.">
          <div className="grid gap-4"><AjustesIa v={{ pacs_ia_activa: s.b<boolean>('pacs_ia_activa') ? '1' : '0', pacs_ia_limite_diario: String(s.b<number>('pacs_ia_limite_diario')) }}
            set={(k, x) => s.poner(k, k === 'pacs_ia_activa' ? x === '1' : Math.max(1, Math.min(1000, Math.round(Number(x)) || 1)))} /></div>
        </Tarjeta>
      </>;
    }}</MarcoSeccion>
  );
}
