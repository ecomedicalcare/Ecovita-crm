import { Link } from 'react-router-dom';
import { Alternar, Icono, Interruptor, nf, Deslizable } from '@/kit';
import { Fila, Tarjeta } from '../empresa/piezas';
import { LegalesCorreo, LegalesPdf } from './LegalesVistas';
import { MarcoSeccion, useSeccion, type Seccion } from './useSeccion';
import './certificados.css';
import './legales.css';

/**
 * Documentos clínicos › Documentos legales = pestaña «legales» del CRM (RONDA 40b): de un vistazo, Quién firma (con el
 * mapa de firmas), Modo paciente (con la tableta), PDF firmado, Correo y Bandeja. Las claves dl_* que lee el módulo
 * Médico-legales de Ecognia (medicolegal/opciones.ts). Las plantillas se editan en Documentos médicos › Plantillas.
 */
export function Rango({ s, k, min, max, paso, unidad, etiqueta }: { s: Seccion; k: string; min: number; max: number; paso: number; unidad: string; etiqueta: string }) {
  const v = s.b<number>(k), poner = (n: number) => s.poner(k, Math.max(min, Math.min(max, Math.round(n) || min)));
  return (
    <div className="cfg-dl-rango"><input type="range" min={min} max={max} step={paso} value={v} onChange={(e) => poner(Number(e.target.value))} aria-label={etiqueta} />
      <span><input type="number" className="ck-input" min={min} max={max} value={v} onChange={(e) => poner(Number(e.target.value))} aria-label={etiqueta} /> {unidad}</span></div>
  );
}

function Firmantes({ s }: { s: Seccion }) {
  const edad = s.b<number>('dl_mayoria_edad'), tes = s.b<string>('dl_testigo'), on = (k: string) => s.b<boolean>(k);
  return (
    <Tarjeta id="cfgDlFirmantes" icono="users-round" tinte="violet" titulo="Quién firma" desc="Paciente o representante, testigo y médico. La hoja de la derecha muestra cómo quedan las firmas.">
      <div className="cfg-split">
        <div className="ck-apilado">
          <span className="ck-lbl"><Icono n="baby" /> Mayoría de edad</span>
          <Rango s={s} k="dl_mayoria_edad" min={14} max={21} paso={1} unidad="años" etiqueta="Mayoría de edad" />
          <small className="cfg-hint">Un paciente de menos de {edad} años lo firma su madre, padre o tutor.</small>
          {([['dl_rep_menor', 'Con un menor, firma el representante', '«Representante legal» viene elegido; el personal puede cambiarlo'],
            ['dl_rep_cedula_req', 'Cédula del representante obligatoria', 'No se guarda la firma si falta'],
            ['dl_medico_req', 'Médico que realiza obligatorio', 'No se firma sin elegir el médico; su firma y CMD salen en «Por la institución»']] as const).map(([k, t, d]) => (
            <Fila key={k} titulo={t} desc={d}><Interruptor checked={on(k)} onChange={(e) => s.poner(k, e.target.checked)} aria-label={t} /></Fila>))}
          <span className="ck-lbl">Testigo</span>
          <div className="cfg-dl-opts" role="radiogroup" aria-label="Testigo">{([['opcional', 'eye', 'Opcional', 'El personal lo agrega si hace falta.'], ['obligatorio', 'badge-check', 'Obligatorio', 'Cada documento pide nombre y firma del testigo, también en modo paciente.'],
            ['oculto', 'eye-off', 'No se usa', 'No aparece en la pantalla ni en el PDF.']] as const).map(([v, ic, t, d]) => (
            <button key={v} type="button" role="radio" aria-checked={tes === v} className={`cfg-dl-opt${tes === v ? ' is-on' : ''}`} onClick={() => s.poner('dl_testigo', v)}><b><Icono n={ic} /> {t}</b><small>{d}</small></button>))}</div>
        </div>
        <figure className="cfg-dl-hoja" aria-label="Vista previa de las firmas"><figcaption>Así quedan las firmas</figcaption>
          <small><Icono n="user-round-check" /> Quien otorga el consentimiento</small>
          <div className="cfg-dl-hoja__fila"><span className="cfg-dl-f"><em /><b>{on('dl_rep_menor') ? 'El paciente' : 'El paciente'}</b><small>{on('dl_rep_menor') ? `o su representante si es menor de ${edad}` : 'siempre el paciente'}</small></span>
            {tes !== 'oculto' && <span className={`cfg-dl-f${tes === 'opcional' ? ' is-op' : ''}`}><em /><b>Testigo</b><small>{tes}</small></span>}</div>
          <small><Icono n="landmark" /> Por la institución</small>
          <div className="cfg-dl-hoja__fila"><span className={`cfg-dl-f${on('dl_medico_req') ? '' : ' is-op'}`}><em /><b>Médico que realiza</b><small>{on('dl_medico_req') ? 'obligatorio' : 'si se elige'}</small></span>
            <span className="cfg-dl-f"><em /><b>Director médico</b><small>con el sello</small></span></div>
        </figure>
      </div>
    </Tarjeta>
  );
}

function Kiosco({ s }: { s: Seccion }) {
  const lect = s.b<number>('dl_k_lectura_min');
  return (
    <Tarjeta id="cfgDlKiosco" icono="tablet" tinte="teal" titulo="Modo paciente" desc="La pantalla completa que recibe el paciente en la tableta para leer, confirmar y firmar">
      <div className="cfg-split">
        <div className="ck-apilado">
          <label className="ck-field"><span className="ck-lbl">Mensaje de bienvenida</span><textarea className="ck-textarea" rows={2} maxLength={300} value={s.b<string>('dl_k_bienvenida')} onChange={(e) => s.poner('dl_k_bienvenida', e.target.value)} /></label>
          <label className="ck-field"><span className="ck-lbl">Mensaje al terminar</span><input className="ck-input" maxLength={160} value={s.b<string>('dl_k_despedida')} onChange={(e) => s.poner('dl_k_despedida', e.target.value)} /></label>
          <span className="ck-lbl">Tamaño de letra al empezar</span>
          <Alternar etiqueta="Tamaño de letra" valor={String(s.b<number>('dl_k_letra'))} onCambiar={(v) => s.poner('dl_k_letra', Number(v))} opciones={[{ valor: '100', etiqueta: 'Normal' }, { valor: '115', etiqueta: 'Grande' }, { valor: '130', etiqueta: 'Muy grande' }]} />
          <span className="ck-lbl"><Icono n="timer" /> Tiempo mínimo de lectura</span>
          <Rango s={s} k="dl_k_lectura_min" min={0} max={600} paso={15} unidad="s" etiqueta="Tiempo mínimo de lectura" />
          <small className="cfg-hint">0 = sin mínimo. «Ya lo leí» se activa al llegar al final y, si pones un mínimo, cuando pasa ese tiempo.</small>
          <span className="ck-lbl"><Icono n="lock-keyhole" /> El personal sale manteniendo el candado</span>
          <Rango s={s} k="dl_k_salida_seg" min={1} max={5} paso={1} unidad="s" etiqueta="Segundos del candado" />
          <Fila titulo="Botón «Leer en voz alta»" desc="Usa la voz en español de la tableta; si no tiene, se esconde solo"><Interruptor checked={s.b<boolean>('dl_k_voz')} onChange={(e) => s.poner('dl_k_voz', e.target.checked)} aria-label="Leer en voz alta" /></Fila>
        </div>
        <figure className="cfg-dl-tab" aria-label="Vista previa del modo paciente" style={{ ['--f' as string]: s.b<number>('dl_k_letra') / 100 }}>
          <div className="cfg-dl-tab__barra"><b>Consentimiento informado</b><span><i>A−</i><i>A+</i>{s.b<boolean>('dl_k_voz') && <i><Icono n="volume-2" /></i>}<i title={`Mantener ${s.b<number>('dl_k_salida_seg')} s`}><Icono n="lock" /></i></span></div>
          <div className="cfg-dl-tab__hola"><Icono n="hand-heart" /><strong>Hola, Ana</strong><p>{s.b<string>('dl_k_bienvenida')}</p><em>Empezar a leer</em>
            <small>{lect ? `«Ya lo leí» se activa a los ${lect} s` : 'Sin tiempo mínimo de lectura'}</small></div>
          <figcaption>{s.b<string>('dl_k_despedida')}</figcaption>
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
        <section className="cfg-hero" aria-label="De un vistazo">
          <div className="cfg-hero__main"><span className="cfg-hero__logo"><Icono n="file-signature" /></span>
            <div><small>Documentos legales</small><b>{nf(e.mes ?? 0)} firmado{e.mes === 1 ? '' : 's'} este mes</b><span>{nf(e.tpl ?? 0)} plantillas activas · {nf(e.rev ?? 0)} revocados este año</span></div></div>
          <div className={e.atr ? 'cfg-dl-alerta' : ''}><small>Por firmar</small><b><Icono n="hourglass" /> {nf(e.pend ?? 0)}</b>
            <span>{e.atr ? `${nf(e.atr)} con más de ${pd} días` : `Ninguno atrasado (más de ${pd} días)`}</span></div>
          <div><small>Firmados por el propio paciente</small><span className="cfg-hp-meter"><i style={{ width: `${pct}%` }} /></span><span><b>{pct} %</b> en modo paciente · últimos 90 días</span></div>
        </section>
        <Deslizable como="nav" className="cfg-hor-nav" aria-label="Secciones de Documentos legales">
          <a href="#cfgDlFirmantes"><Icono n="users-round" /> Firmantes</a><a href="#cfgDlKiosco"><Icono n="tablet" /> Modo paciente</a><a href="#cfgDlPdf"><Icono n="file-text" /> PDF</a>
          <a href="#cfgDlCorreo"><Icono n="mail" /> Correo</a><a href="#cfgDlBandeja"><Icono n="inbox" /> Bandeja</a>
        </Deslizable>
        <Firmantes s={s} />
        <Kiosco s={s} />
        <LegalesPdf s={s} />
        <LegalesCorreo s={s} />
        <Tarjeta id="cfgDlBandeja" icono="inbox" tinte="amber" titulo="Bandeja" desc="Cuándo un documento «por firmar» se marca como atrasado">
          <span className="ck-lbl"><Icono n="alarm-clock" /> Marcar en ámbar a los</span>
          <Rango s={s} k="dl_pend_dias" min={1} max={60} paso={1} unidad="días" etiqueta="Días para marcar atrasado" />
          <div className="cfg-dl-fila" aria-hidden="true"><span><Icono n="file-pen-line" /><b>Consentimiento informado</b><small>DL-2026-000124</small></span><span><b>Ana Ejemplo</b><small>34 años · F</small></span>
            <span className="cfg-dl-fila__tags"><em className="is-pend"><Icono n="hourglass" /> Por firmar</em><em className="is-espera"><Icono n="alarm-clock" /> {pd} días esperando</em></span></div>
        </Tarjeta>
        <Link to="/plantillas?pestana=legales" className="ck-card cfg-dl-link"><span><Icono n="layout-template" /></span>
          <span><b>Plantillas de documentos ({nf(e.tpl ?? 0)} activas)</b><small>Texto, puntos que confirma el paciente, lectura guiada y palabras clave: en Documentos médicos › Plantillas.</small></span><Icono n="arrow-right" /></Link>
      </>;
    }}</MarcoSeccion>
  );
}
