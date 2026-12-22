import { useRef } from 'react';
import { AVISO_DEF, EJEMPLO_AVISO, MOMENTOS, type ClaveCorreo } from '@ecovita/shared';
import { Boton, Icono, PestanasGoo } from '@/kit';
import { Tarjeta } from '../empresa/piezas';
import type { Seccion } from '../secciones/useSeccion';
import { EnlaceCorreos } from '@/modulos/plantillas/correos/EnlaceCorreos';

/**
 * Estudio de correos (cfg-nt-correos del CRM, RONDA 46) con la «vista previa real» de Carlos: el correo tal como le llega
 * al paciente (bandeja, remitente, asunto y el diseño del correo de la Agenda) con datos de ejemplo. Vacío = el de siempre.
 */
/** doc-5b: estos avisos (con su WhatsApp y su SMS) se editan ahora en Plantillas › Correos › Agenda. */
const EN_PLANTILLAS: Record<string, ClaveCorreo> = { send_confirmation: 'confirmacion', send_reminder: 'recordatorio', send_cancellation: 'cancelacion',
  send_noshow: 'no_show', send_thank_you: 'agradecimiento' };
const llenar = (t: string, d: Record<string, string>) => t.replace(/\{(\w+)\}/g, (m, k: string) => d[k] ?? m);

export function Correos({ s, activo, setActivo, info }: { s: Seccion; activo: string; setActivo: (k: string) => void; info: { clinica: string; remitente: string; correo: string; telefono: string } }) {
  const m = MOMENTOS.find((x) => x.k === activo) ?? MOMENTOS[0]!, ref = useRef<HTMLTextAreaElement | HTMLInputElement | null>(null);
  const asunto = s.b<string>(m.asunto) ?? '', cuerpo = s.b<string>(m.cuerpo) ?? '';
  const d = { ...EJEMPLO_AVISO, clinica: info.clinica, telefono: info.telefono || EJEMPLO_AVISO.telefono };
  const vAs = llenar(asunto || AVISO_DEF[m.asunto] || '', d), vCu = llenar(cuerpo || AVISO_DEF[m.cuerpo] || '', d);
  const insertar = (v: string) => {
    const el = ref.current, k = el?.tagName === 'INPUT' ? m.asunto : m.cuerpo, t = s.b<string>(k) || AVISO_DEF[k] || '';
    const a = el?.selectionStart ?? t.length, z = el?.selectionEnd ?? t.length;
    s.poner(k, t.slice(0, a) + `{${v}}` + t.slice(z));
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(a + v.length + 2, a + v.length + 2); });
  };
  const apagado = !s.b<boolean>(m.k);
  return (
    <Tarjeta id="cfgNtCorreos" icono="mail-check" tinte="emerald" titulo="Estudio de correos" desc="Asunto y mensaje de cada momento. Vacío = el texto de siempre. A la derecha, cómo le llega al paciente.">
      <PestanasGoo etiqueta="Correo" activa={m.k} onCambiar={setActivo} pestanas={MOMENTOS.map((x) => ({ valor: x.k, etiqueta: x.t, icono: x.ico }))} />
      {apagado && <p className="cfg-hub-res is-mal"><Icono n="bell-off" /><span>Este momento está apagado: el correo no se envía. <button type="button" className="cfg-link" onClick={() => s.poner(m.k, true)}>Prenderlo</button></span></p>}
      {EN_PLANTILLAS[m.k] ? (
        <EnlaceCorreos correo={EN_PLANTILLAS[m.k]!} texto="Este aviso, con su WhatsApp y su SMS, se edita en Plantillas › Correos › Agenda." />
      ) : (
      <div className="cfg-split cfg-nt-estudio">
        <div className="ck-apilado">
          <label className="ck-field"><span className="ck-lbl">Asunto</span><input className="ck-input" maxLength={200} value={asunto} placeholder={AVISO_DEF[m.asunto]}
            onFocus={(e) => { ref.current = e.currentTarget; }} onChange={(e) => s.poner(m.asunto, e.target.value)} /></label>
          <label className="ck-field"><span className="ck-lbl">Mensaje</span><textarea className="ck-textarea" rows={9} maxLength={4000} value={cuerpo} placeholder={AVISO_DEF[m.cuerpo]}
            onFocus={(e) => { ref.current = e.currentTarget; }} onChange={(e) => s.poner(m.cuerpo, e.target.value)} /></label>
          {m.k === 'send_encuesta' && <div className="cfg-hub-grid">
            <label className="ck-field"><span className="ck-lbl">Enlace de la encuesta</span><input className="ck-input" type="url" maxLength={300} value={s.b<string>('encuesta_url') ?? ''} placeholder="https://forms.gle/…" onChange={(e) => s.poner('encuesta_url', e.target.value)} /><small className="cfg-hint">Va en {'{enlace}'}.</small></label>
            <label className="ck-field"><span className="ck-lbl">Enviar a las</span><span className="cfg-sufijo"><input className="ck-input" type="number" min={1} max={168} value={s.b<number>('encuesta_horas')} onChange={(e) => s.poner('encuesta_horas', Math.max(1, Math.min(168, Math.round(Number(e.target.value)) || 1)))} /><em>horas de completar la cita</em></span></label>
          </div>}
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span>Insertar:</span>{m.vars.map((v) => <button key={v} type="button" className="ck-chip font-mono text-xs" onMouseDown={(e) => e.preventDefault()} onClick={() => insertar(v)}>{`{${v}}`}</button>)}</div>
          <div className="cfg-nt-acc">{(asunto || cuerpo) && <Boton variante="ghost" tamano="sm" icono="rotate-ccw" onClick={() => { s.poner(m.asunto, ''); s.poner(m.cuerpo, ''); }}>Volver al de siempre</Boton>}
            {!cuerpo && <Boton variante="ghost" tamano="sm" icono="pencil" onClick={() => s.poner(m.cuerpo, AVISO_DEF[m.cuerpo] ?? '')}>Editar a partir del de siempre</Boton>}</div>
        </div>
        <figure className="cfg-nt-mail" aria-label="Vista previa del correo">
          <div className="cfg-nt-mail__bandeja"><span className="cfg-nt-mail__av">{info.remitente.slice(0, 1).toUpperCase()}</span>
            <span><b>{info.remitente}</b><small>{info.correo || 'avisos@clinica.com'} · para {EJEMPLO_AVISO.nombre}</small></span><small>9:41</small></div>
          <div className="cfg-nt-mail__asunto">{vAs}</div>
          <div className="cfg-nt-mail__cuerpo">
            <div className="cfg-nt-mail__cab">{m.t}</div>
            <div className="cfg-nt-mail__hoja"><p>{m.k === 'send_noshow' ? 'Estimado/a' : 'Hola,'} <b>{EJEMPLO_AVISO.nombre}</b></p><div className="cfg-nt-mail__caja">{vCu}</div>
              <small>Este es un correo automático, por favor no responda.</small></div>
          </div>
          <figcaption>Vista previa con datos de ejemplo</figcaption>
        </figure>
      </div>
      )}
    </Tarjeta>
  );
}
