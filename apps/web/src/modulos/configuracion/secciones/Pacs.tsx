import { Link } from 'react-router-dom';
import { Boton, Deslizable, Icono, Interruptor, MiniMedidor, Rotulo, nf, toast } from '@/kit';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { AjustesIa } from '../../pacs/retencion/AjustesIa';
import { Fila, Tarjeta } from '../empresa/piezas';
import { Rango } from './Legales';
import { FirmaSello } from './PacsFirma';
import { PacsCorreo, PacsRetencion } from './PacsPartes';
import { PacsEquipos } from './PacsEquipos';
import { PacsPuente } from './PacsPuente';
import { MarcoSeccion, useSeccion, type Seccion } from './useSeccion';
import './legales.css';
import { AYUDA, CELDA, CELDA_PRINCIPAL, LOGO_CELDA, NAV_SECCIONES, VISTAZO } from '../clases';

/**
 * Servicios y operación › PACS = pestaña «pacs» del CRM (RONDA 34): de un vistazo, Flujo de trabajo, Vigencia, Correo al
 * paciente, Firma y sello, Retención (con la vista previa de lo que entraría hoy), Puente con los equipos (pacs-d1) y
 * Plantillas. Son las claves pacs_* que ya lee el PACS de Ecognia. Pasó a Tailwind en pacs-d1 (Carlos, 22-dic-2026:
 * «Pasarla a Tailwind ahora»); sus reglas cfg-px-* salieron de pacs.css.
 */
const MOD: [string, string, string][] = [['ECO', 'Ecografía', 'bg-pacs-eco/10 text-pacs-eco'], ['RX', 'Radiografía', 'bg-pacs-rx/10 text-pacs-rx'],
  ['TAC', 'Tomografía', 'bg-pacs-tac/10 text-pacs-tac'], ['RMN', 'Resonancia', 'bg-pacs-rmn/10 text-pacs-rmn'], ['OTR', 'Otro', 'bg-pacs-otr/10 text-pacs-otr']];
export const anios = (m: number) => (m % 12 === 0 ? `${m / 12} ${m === 12 ? 'año' : 'años'}` : `${m} meses`);
export const fechaLarga = (d: Date) => d.toLocaleDateString('es-DO', { day: 'numeric', month: 'long', year: 'numeric' });

const OPCION = 'flex cursor-pointer items-center gap-4 rounded-md border border-border bg-card p-4 text-left text-foreground transition-shadow';
const BARRA = 'block h-2 rounded-full';

/** Mini vista de cada forma de abrir la lista: por paciente (agrupada) o por estudio (una fila cada uno). */
function Demo({ v }: { v: 'paciente' | 'estudio' }) {
  const a = <i className={cn(BARRA, 'bg-primary/50')} />, b = <i className={cn(BARRA, 'bg-pacs-rx/50')} />;
  const sub = (n: number) => <em className="flex flex-col gap-1 pl-2">{Array.from({ length: n }, (_, i) => <u key={i} className="block h-1 rounded-full bg-border" />)}</em>;
  return <span className="flex w-16 flex-none flex-col gap-1 rounded-lg bg-muted p-2" aria-hidden="true">{v === 'paciente' ? <>{a}{sub(3)}{b}{sub(2)}</> : <>{a}{a}{b}{a}</>}</span>;
}

function Flujo({ s }: { s: Seccion }) {
  const vista = s.b<string>('pacs_lista_vista'), probar = async () => {
    try { const r = await api<{ ok: boolean; msg: string }>('/api/pacs/probar_recordatorio', { method: 'POST', body: '{}' }); toast(r.ok ? 'ok' : 'warn', r.msg); } catch (e) { toast('error', (e as Error).message); }
  };
  return (
    <Tarjeta id="cfgPxFlujo" icono="list-checks" tinte="blue" titulo="Flujo de trabajo" desc="Cómo abre la lista de PACS y cuándo un estudio sin informe se considera atrasado">
      <Rotulo>La lista de PACS abre</Rotulo>
      <div className="grid grid-cols-1 gap-2 md:grid-cols-2" role="radiogroup" aria-label="Vista por defecto de la lista">
        {([['paciente', 'users-round', 'Por paciente', 'Cada paciente una sola vez, con su estudio más reciente y su historial. Recomendado.'],
          ['estudio', 'list', 'Por estudio', 'Una fila por estudio, como antes. Útil para trabajo masivo.']] as const).map(([v, ic, t, d]) => (
          <button key={v} type="button" role="radio" aria-checked={vista === v} className={cn(OPCION, vista === v && 'border-primary ring-3 ring-primary/20')} onClick={() => s.poner('pacs_lista_vista', v)}>
            <Demo v={v} />
            <span className="flex min-w-0 flex-col gap-2"><b className="inline-flex items-center gap-2 text-sm"><Icono n={ic} /> {t}</b><small className="text-xs text-muted-foreground">{d}</small></span></button>))}
      </div>
      <small className={AYUDA}>Es la vista con que abre para todos. Cada persona puede cambiarla en la lista y PACS le recuerda su elección.</small>
      <Rotulo><Icono n="bell" /> Un estudio sin informe firmado está atrasado a los</Rotulo>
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
  const punto = (ic: string, t: string, v: string) => (
    <span className="flex items-center gap-2 text-sm"><Icono n={ic} className="size-5 flex-none text-primary" /><span className="flex flex-col"><small className="text-2xs text-muted-foreground">{t}</small><b>{v}</b></span></span>);
  return (
    <Tarjeta id="cfgPxVig" icono="calendar-clock" tinte="emerald" titulo="Vigencia del informe firmado" desc="Hasta cuándo el informe se considera válido en la lista, en el PDF y en la página «Verificar PACS» del QR">
      <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Meses de vigencia">
        {[3, 6, 12, 24].map((x) => <button key={x} type="button" role="radio" aria-checked={m === x} className={cn('ck-chip', m === x && 'is-active')} onClick={() => s.poner('pacs_vigencia_meses', x)}>{x} meses</button>)}
        <button type="button" role="radio" aria-checked={otra} className={cn('ck-chip', otra && 'is-active')} onClick={() => !otra && s.poner('pacs_vigencia_meses', 9)}>Otra</button>
        {otra && <input type="number" className="ck-input w-20" min={1} max={24} value={m} aria-label="Meses (1 a 24)" onChange={(e) => s.poner('pacs_vigencia_meses', Math.max(1, Math.min(24, Math.round(Number(e.target.value)) || 1)))} />}
      </div>
      <div className="flex flex-wrap items-center gap-4 rounded-md bg-muted p-4" aria-live="polite">
        {punto('signature', 'Se firma', 'hoy')}
        <span className="flex min-w-32 flex-1 flex-col items-end gap-2">
          <span className="flex w-full overflow-hidden rounded-full animable:animate-entra" aria-hidden="true"><i className={cn(BARRA, 'w-11/12 bg-primary')} /><i className={cn(BARRA, 'w-1/12 bg-aviso')} /></span>
          <em className="text-2xs font-bold text-aviso-texto not-italic">avisa el {aviso.toLocaleDateString('es-DO')}</em>
        </span>
        {punto('alarm-clock', 'Vence', fechaLarga(vence))}
      </div>
      <small className={AYUDA}>La vigencia se cuenta desde la firma, así que el cambio aplica también a los informes ya firmados. Recomendado: 6 meses.</small>
    </Tarjeta>
  );
}

function Plantillas({ pl }: { pl: Record<string, number> }) {
  const tot = Object.values(pl).reduce((a, b) => a + b, 0);
  return (
    <Tarjeta id="cfgPxPlant" icono="layout-template" tinte="indigo" titulo="Plantillas de informe" desc="Se crean, ordenan y clasifican en su propia página, con vista previa del PDF">
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex flex-col"><b className="text-3xl leading-none tabular-nums">{nf(tot)}</b><span className="text-xs text-muted-foreground">plantilla{tot === 1 ? '' : 's'} activa{tot === 1 ? '' : 's'}</span></div>
        <div className="flex flex-1 flex-wrap gap-2">{MOD.filter(([k]) => k !== 'OTR' || pl[k]).map(([k, l, c]) => (
          <span key={k} className={cn('grid grid-cols-2 items-baseline gap-x-2 rounded-md p-2 font-extrabold', c, !pl[k] && 'opacity-50')}>
            <b>{k}</b>{pl[k] ?? 0}<small className="col-span-2 text-2xs font-semibold text-muted-foreground">{l}</small></span>))}</div>
        <Link className="ck-btn ck-btn--soft" to="/pacs/plantillas"><Icono n="layout-template" /> Abrir Plantillas de informe</Link>
      </div>
    </Tarjeta>
  );
}

export function Pacs() {
  const s = useSeccion('pacs');
  return (
    <MarcoSeccion s={s} titulo="configuración PACS">{() => {
      const e = s.d!.extra as Record<string, number> & { plantillas: Record<string, number>; ultimo: { fecha: string; movidos: number } | null }, vig = s.b<number>('pacs_vigencia_meses');
      const on = s.b<boolean>('pacs_purga_activa');
      return <>
        <section className={VISTAZO} aria-label="De un vistazo">
          <div className={CELDA_PRINCIPAL}><span className={LOGO_CELDA}><Icono n="monitor" /></span>
            <div className={CELDA}><small>PACS Imágenes Médicas</small><b>{nf(e.est ?? 0)} estudios activos</b><span>de {nf(e.pac ?? 0)} paciente{e.pac === 1 ? '' : 's'} · {nf(e.pap ?? 0)} en la papelera</span></div></div>
          <div className={CELDA}><small>Informes firmados vigentes</small><MiniMedidor valor={e.vig ?? 0} total={e.firm ?? 0} />
            <span><b>{nf(e.vig ?? 0)}</b> de {nf(e.firm ?? 0)} · vigencia de <b>{vig} {vig === 1 ? 'mes' : 'meses'}</b></span></div>
          <div className={CELDA}><small>Retención automática</small><b className={cn(on && 'text-ok-texto')}><Icono n={on ? 'shield-check' : 'shield'} /> {on ? `Activa · ${anios(s.b<number>('pacs_purga_meses'))}` : 'Apagada'}</b>
            <span>{e.ultimo?.fecha ? `Última: ${new Date(e.ultimo.fecha).toLocaleString('es-DO')} · ${e.ultimo.movidos} a la papelera` : 'Todavía no se ha ejecutado'}</span></div>
        </section>
        <Deslizable como="nav" className={NAV_SECCIONES} aria-label="Secciones de PACS">
          <a href="#cfgPxFlujo"><Icono n="list-checks" /> Flujo de trabajo</a><a href="#cfgPxVig"><Icono n="calendar-clock" /> Vigencia</a><a href="#cfgPxCorreo"><Icono n="mail" /> Correo al paciente</a>
          <a href="#cfgPxPdf"><Icono n="stamp" /> Firma y sello</a><a href="#cfgPxRet"><Icono n="archive" /> Retención</a><a href="#cfgPxPuente"><Icono n="server-cog" /> Equipos</a>
          <a href="#cfgPxPlant"><Icono n="layout-template" /> Plantillas</a><a href="#cfgPxIa"><Icono n="sparkles" /> IA</a>
        </Deslizable>
        <Flujo s={s} />
        <Vigencia s={s} />
        <PacsCorreo s={s} />
        <FirmaSello s={s} />
        <PacsRetencion s={s} />
        <PacsPuente />
        <PacsEquipos />
        <Plantillas pl={e.plantillas ?? {}} />
        <Tarjeta id="cfgPxIa" icono="sparkles" tinte="violet" titulo="Asistente del informe (IA)" desc="Encendido y límite diario. El proveedor y las claves irán al área Inteligencia cuando se defina.">
          <AjustesIa v={{ pacs_ia_activa: s.b<boolean>('pacs_ia_activa') ? '1' : '0', pacs_ia_limite_diario: String(s.b<number>('pacs_ia_limite_diario')) }}
            set={(k, x) => s.poner(k, k === 'pacs_ia_activa' ? x === '1' : Math.max(1, Math.min(1000, Math.round(Number(x)) || 1)))} />
        </Tarjeta>
      </>;
    }}</MarcoSeccion>
  );
}
