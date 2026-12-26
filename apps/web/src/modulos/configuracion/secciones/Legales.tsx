import { Link } from 'react-router-dom';
import { Alternar, Campo, CampoArea, Deslizable, Icono, Interruptor, Rotulo, nf } from '@/kit';
import { GrupoOpciones, Opcion } from '@/components/ecognia/Chips';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { Fila, Tarjeta } from '../empresa/piezas';
import { LegalesCorreo, LegalesPdf } from './LegalesVistas';
import { Rango } from './Rango';
import { MarcoSeccion, useSeccion, type Seccion } from './useSeccion';
import { AYUDA, BARRA_USO, CELDA, CELDA_PRINCIPAL, CON_PREVIA, ICONO_TONO, LOGO_CELDA, NAV_SECCIONES, PREVIA, VISTAZO } from '../clases';

/**
 * Documentos clínicos › Documentos legales = pestaña «legales» del CRM (RONDA 40b): de un vistazo, Quién firma (con el
 * mapa de firmas), Modo paciente (con la tableta), PDF firmado, Correo y Bandeja. Las claves dl_* que lee el módulo
 * Médico-legales de Ecognia (medicolegal/opciones.ts). Las plantillas se editan en Documentos médicos › Plantillas.
 */
export { Rango };

/** Raya de firma de la hoja de ejemplo; `tenue` cuando esa firma es opcional. */
const firma = (tenue: boolean) => cn('flex flex-col items-center gap-0.5 text-center', tenue && 'opacity-55');
const RAYA_FIRMA = 'h-6 w-4/5 border-b border-papel-linea';

function Firmantes({ s }: { s: Seccion }) {
  const edad = s.b<number>('dl_mayoria_edad'), tes = s.b<string>('dl_testigo'), on = (k: string) => s.b<boolean>(k);
  return (
    <Tarjeta id="cfgDlFirmantes" icono="users-round" tinte="violet" titulo="Quién firma" desc="Paciente o representante, testigo y médico. La hoja de la derecha muestra cómo quedan las firmas.">
      <div className={CON_PREVIA}>
        <div className="flex min-w-0 flex-col gap-4">
          <Rotulo><Icono n="baby" /> Mayoría de edad</Rotulo>
          <Rango s={s} k="dl_mayoria_edad" min={14} max={21} paso={1} unidad="años" etiqueta="Mayoría de edad" />
          <small className={AYUDA}>Un paciente de menos de {edad} años lo firma su madre, padre o tutor.</small>
          {([['dl_rep_menor', 'Con un menor, firma el representante', '«Representante legal» viene elegido; el personal puede cambiarlo'],
            ['dl_rep_cedula_req', 'Cédula del representante obligatoria', 'No se guarda la firma si falta'],
            ['dl_medico_req', 'Médico que realiza obligatorio', 'No se firma sin elegir el médico; su firma y CMD salen en «Por la institución»']] as const).map(([k, t, d]) => (
            <Fila key={k} titulo={t} desc={d}><Interruptor checked={on(k)} onChange={(e) => s.poner(k, e.target.checked)} aria-label={t} /></Fila>))}
          <GrupoOpciones etiqueta="Testigo">{([['opcional', 'eye', 'Opcional', 'El personal lo agrega si hace falta.'], ['obligatorio', 'badge-check', 'Obligatorio', 'Cada documento pide nombre y firma del testigo, también en modo paciente.'],
            ['oculto', 'eye-off', 'No se usa', 'No aparece en la pantalla ni en el PDF.']] as const).map(([v, ic, t, d]) => (
            <Opcion key={v} icono={ic} seleccionado={tes === v} detalle={d} onClick={() => s.poner('dl_testigo', v)}>{t}</Opcion>))}</GrupoOpciones>
        </div>
        <figure className={cn(PREVIA, 'm-0 gap-2 rounded-lg bg-papel p-4 text-xs text-papel-texto shadow-hoja [&_small]:text-papel-tenue')} aria-label="Vista previa de las firmas">
          <figcaption className="text-sm font-extrabold">Así quedan las firmas</figcaption>
          <small className="flex items-center gap-1 font-bold [&_svg]:size-3.5"><Icono n="user-round-check" /> Quien otorga el consentimiento</small>
          <div className="grid grid-cols-2 gap-2"><span className={firma(false)}><em className={RAYA_FIRMA} /><b>El paciente</b><small className="text-ficha">{on('dl_rep_menor') ? `o su representante si es menor de ${edad}` : 'siempre el paciente'}</small></span>
            {tes !== 'oculto' && <span className={firma(tes === 'opcional')}><em className={RAYA_FIRMA} /><b>Testigo</b><small className="text-ficha">{tes}</small></span>}</div>
          <small className="flex items-center gap-1 font-bold [&_svg]:size-3.5"><Icono n="landmark" /> Por la institución</small>
          <div className="grid grid-cols-2 gap-2"><span className={firma(!on('dl_medico_req'))}><em className={RAYA_FIRMA} /><b>Médico que realiza</b><small className="text-ficha">{on('dl_medico_req') ? 'obligatorio' : 'si se elige'}</small></span>
            <span className={firma(false)}><em className={RAYA_FIRMA} /><b>Director médico</b><small className="text-ficha">con el sello</small></span></div>
        </figure>
      </div>
    </Tarjeta>
  );
}

function Kiosco({ s }: { s: Seccion }) {
  const lect = s.b<number>('dl_k_lectura_min');
  return (
    <Tarjeta id="cfgDlKiosco" icono="tablet" tinte="teal" titulo="Modo paciente" desc="La pantalla completa que recibe el paciente en la tableta para leer, confirmar y firmar">
      <div className={CON_PREVIA}>
        <div className="flex min-w-0 flex-col gap-4">
          <CampoArea etiqueta="Mensaje de bienvenida" rows={2} maxLength={300} value={s.b<string>('dl_k_bienvenida')} onChange={(e) => s.poner('dl_k_bienvenida', e.target.value)} />
          <Campo etiqueta="Mensaje al terminar" maxLength={160} value={s.b<string>('dl_k_despedida')} onChange={(e) => s.poner('dl_k_despedida', e.target.value)} />
          <Rotulo>Tamaño de letra al empezar</Rotulo>
          <div><Alternar etiqueta="Tamaño de letra" valor={String(s.b<number>('dl_k_letra'))} onCambiar={(v) => s.poner('dl_k_letra', Number(v))} opciones={[{ valor: '100', etiqueta: 'Normal' }, { valor: '115', etiqueta: 'Grande' }, { valor: '130', etiqueta: 'Muy grande' }]} /></div>
          <Rotulo><Icono n="timer" /> Tiempo mínimo de lectura</Rotulo>
          <Rango s={s} k="dl_k_lectura_min" min={0} max={600} paso={15} unidad="s" etiqueta="Tiempo mínimo de lectura" />
          <small className={AYUDA}>0 = sin mínimo. «Ya lo leí» se activa al llegar al final y, si pones un mínimo, cuando pasa ese tiempo.</small>
          <Rotulo><Icono n="lock-keyhole" /> El personal sale manteniendo el candado</Rotulo>
          <Rango s={s} k="dl_k_salida_seg" min={1} max={5} paso={1} unidad="s" etiqueta="Segundos del candado" />
          <Fila titulo="Botón «Leer en voz alta»" desc="Usa la voz en español de la tableta; si no tiene, se esconde solo"><Interruptor checked={s.b<boolean>('dl_k_voz')} onChange={(e) => s.poner('dl_k_voz', e.target.checked)} aria-label="Leer en voz alta" /></Fila>
        </div>
        <figure className="m-0 flex min-w-0 flex-col overflow-hidden rounded-3xl border-8 border-cfg-oscuro bg-papel letra-escala text-papel-texto xl:sticky xl:top-20" aria-label="Vista previa del modo paciente" style={{ ['--f' as string]: s.b<number>('dl_k_letra') / 100 }}>
          <div className="flex items-center justify-between gap-2 border-b border-papel-linea px-3 py-2"><b>Consentimiento informado</b>
            <span className="flex gap-1 [&_i]:inline-grid [&_i]:place-items-center [&_i]:rounded-md [&_i]:bg-papel-linea/50 [&_i]:px-1.5 [&_i]:py-0.5 [&_i]:text-xs [&_i]:not-italic [&_svg]:size-3.5"><i>A−</i><i>A+</i>{s.b<boolean>('dl_k_voz') && <i><Icono n="volume-2" /></i>}<i title={`Mantener ${s.b<number>('dl_k_salida_seg')} s`}><Icono n="lock" /></i></span></div>
          <div className="flex flex-col items-center gap-2 px-4 py-5 text-center [&>svg]:size-8 [&>svg]:text-cert-logo-tinta"><Icono n="hand-heart" /><strong>Hola, Ana</strong><p className="m-0 text-papel-tenue">{s.b<string>('dl_k_bienvenida')}</p>
            <em className="rounded-full bg-cert-logo-tinta px-4 py-2 font-bold text-white not-italic">Empezar a leer</em>
            <small className="text-xs text-papel-tenue">{lect ? `«Ya lo leí» se activa a los ${lect} s` : 'Sin tiempo mínimo de lectura'}</small></div>
          <figcaption className="border-t border-dashed border-papel-linea p-2 text-center text-xs text-papel-tenue">{s.b<string>('dl_k_despedida')}</figcaption>
        </figure>
      </div>
    </Tarjeta>
  );
}

export function Legales() {
  const s = useSeccion('legales');
  return (
    <MarcoSeccion s={s} titulo="documentos legales">{() => {
      const e = s.d!.extra as Record<string, number>, pd = s.b<number>('dl_pend_dias'), pct = e.f90 ? Math.round(((e.k90 ?? 0) / e.f90) * 100) : 0;
      return <>
        <section className={VISTAZO} aria-label="De un vistazo">
          <div className={CELDA_PRINCIPAL}><span className={LOGO_CELDA}><Icono n="file-signature" /></span>
            <div className={CELDA}><small>Documentos legales</small><b>{nf(e.mes ?? 0)} firmado{e.mes === 1 ? '' : 's'} este mes</b><span>{nf(e.tpl ?? 0)} plantillas activas · {nf(e.rev ?? 0)} revocados este año</span></div></div>
          <div className={cn(CELDA, e.atr && '[&_b]:text-aviso-texto')}><small>Por firmar</small><b className="inline-flex items-center gap-1.5 [&_svg]:size-5"><Icono n="hourglass" /> {nf(e.pend ?? 0)}</b>
            <span>{e.atr ? `${nf(e.atr)} con más de ${pd} días` : `Ninguno atrasado (más de ${pd} días)`}</span></div>
          <div className={CELDA}><small>Firmados por el propio paciente</small><span className={BARRA_USO} role="img" aria-label={`${pct} %`}><i className="block h-full rounded-full bg-primary" style={{ width: `${pct}%` }} /></span><span><b>{pct} %</b> en modo paciente · últimos 90 días</span></div>
        </section>
        <Deslizable como="nav" className={NAV_SECCIONES} aria-label="Secciones de Documentos legales">
          <a href="#cfgDlFirmantes"><Icono n="users-round" /> Firmantes</a><a href="#cfgDlKiosco"><Icono n="tablet" /> Modo paciente</a><a href="#cfgDlPdf"><Icono n="file-text" /> PDF</a>
          <a href="#cfgDlCorreo"><Icono n="mail" /> Correo</a><a href="#cfgDlBandeja"><Icono n="inbox" /> Bandeja</a>
        </Deslizable>
        <Firmantes s={s} />
        <Kiosco s={s} />
        <LegalesPdf s={s} />
        <LegalesCorreo s={s} />
        <Tarjeta id="cfgDlBandeja" icono="inbox" tinte="amber" titulo="Bandeja" desc="Cuándo un documento «por firmar» se marca como atrasado">
          <Rotulo><Icono n="alarm-clock" /> Marcar en ámbar a los</Rotulo>
          <Rango s={s} k="dl_pend_dias" min={1} max={60} paso={1} unidad="días" etiqueta="Días para marcar atrasado" />
          <div className="grid grid-cols-1 items-center gap-2 rounded-xl bg-muted/60 px-3 py-2 text-sm sm:grid-cols-3 [&_small]:text-xs [&_small]:text-muted-foreground" aria-hidden="true">
            <span className="flex min-w-0 flex-col"><b className="inline-flex items-center gap-1.5 [&_svg]:size-4"><Icono n="file-pen-line" /> Consentimiento informado</b><small>DL-2026-000124</small></span><span className="flex min-w-0 flex-col"><b>Ana Ejemplo</b><small>34 años · F</small></span>
            <span className="flex flex-wrap gap-1"><Insignia tono="info" icono="hourglass">Por firmar</Insignia><Insignia tono="aviso" icono="alarm-clock">{pd} días esperando</Insignia></span></div>
        </Tarjeta>
        <Link to="/plantillas?pestana=legales" className="flex min-w-0 items-center gap-4 rounded-2xl border border-border bg-card p-4 text-foreground no-underline transition-colors hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none [&>svg]:flex-none"><span className={ICONO_TONO}><Icono n="layout-template" /></span>
          <span className="flex min-w-0 flex-1 flex-col [&_small]:text-sm [&_small]:text-muted-foreground"><b>Plantillas de documentos ({nf(e.tpl ?? 0)} activas)</b><small>Texto, puntos que confirma el paciente, lectura guiada y palabras clave: en Documentos médicos › Plantillas.</small></span><Icono n="arrow-right" /></Link>
      </>;
    }}</MarcoSeccion>
  );
}
