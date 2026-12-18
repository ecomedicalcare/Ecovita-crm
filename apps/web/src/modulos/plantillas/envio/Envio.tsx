import { useRef, useState } from 'react';
import { VARIABLES_ENVIO, type ClaveAjusteIm, type DatosPlantillasIm } from '@ecovita/shared';
import { Alternar, Boton, Icono, Interruptor } from '@/kit';
import { Interr } from '../reglas/Reglas';
import type { Borrador } from '../useBorrador';
import { Telefono, type Canal } from './Telefono';
import { EnlaceCorreos } from '../correos/EnlaceCorreos';

/**
 * «Enviar al paciente» (RONDA 53 del CRM): canales encendidos (y si están listos), los mensajes de correo, WhatsApp y
 * SMS con variables que se insertan donde está el cursor, «El de siempre», doble confirmación de recetas, teléfono del
 * tutor y la vista previa tal como le llega al paciente.
 */
const CANALES: [Canal, string, string, ClaveAjusteIm, string, string][] = [
  ['email', 'mail', 'Correo', 'im_envio_email_on', 'Con el PDF adjunto y el enlace', 'Falta el correo de salida (Notificaciones)'],
  ['whatsapp', 'message-circle', 'WhatsApp', 'im_envio_wa_on', 'Directo por la API de WhatsApp', 'Sin API: se abre WhatsApp con el mensaje listo'],
  ['sms', 'smartphone', 'SMS', 'im_envio_sms_on', 'Por Twilio', 'Sin Twilio: se abre la app de mensajes'],
];
const CAMPOS: Record<Canal, ClaveAjusteIm[]> = { email: ['im_envio_email_asunto', 'im_envio_email_cuerpo'], whatsapp: ['im_envio_wa_texto'], sms: ['im_envio_sms_texto'] };

export function SeccionEnvio({ d, b }: { d: DatosPlantillasIm; b: Borrador }) {
  const aj = b.aj!;
  const [canal, setCanal] = useState<Canal>('email');
  const ult = useRef<{ el: HTMLInputElement | HTMLTextAreaElement; k: ClaveAjusteIm } | null>(null);
  const foco = (k: ClaveAjusteIm) => (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => { ult.current = { el: e.currentTarget, k }; };
  const insertar = (v: string) => {
    const u = ult.current && CAMPOS[canal].includes(ult.current.k) ? ult.current : null;
    const k = u?.k ?? CAMPOS[canal].at(-1)!, el = u?.el;
    const t = String(aj[k]), a = el?.selectionStart ?? t.length, z = el?.selectionEnd ?? a;
    b.poner(k, (t.slice(0, a) + v + t.slice(z)) as never);
    if (el) requestAnimationFrame(() => { el.focus(); el.selectionStart = el.selectionEnd = a + v.length; });
  };
  const deSiempre = () => CAMPOS[canal].forEach((k) => b.poner(k, (d.porDefecto[k] ?? '') as never));
  const texto = (k: ClaveAjusteIm, filas: number, max: number, id: string) => (
    <textarea id={id} className="ck-textarea scroll-sutil" rows={filas} maxLength={max} value={String(aj[k])} onFocus={foco(k)} onChange={(e) => b.poner(k, e.target.value as never)} />
  );
  return (
    <section className="pl-sec">
      <header className="pl-sec__cab"><h2>Enviar al paciente</h2>
        <p>Cada receta u orden se puede enviar por correo, WhatsApp o SMS con el enlace de descarga del PDF. Aquí eliges los canales y escribes los mensajes.</p>
        <EnlaceCorreos correo="indicacion" /></header>
      <div className="pl-canales">
        {CANALES.map(([c, ico, t, k, ok, no]) => {
          const on = aj[k] === true, listo = c === 'whatsapp' ? d.listos.whatsapp : d.listos[c];
          return (
            <label key={c} className={`pl-canal pl-canal--${c}${on ? ' is-on' : ''}`}>
              <span className="pl-canal__ico"><Icono n={ico} /></span>
              <span className="pl-canal__t"><b>{t}</b><small className={listo ? 'is-ok' : 'is-warn'}>{listo ? `● ${ok}` : `○ ${no}`}</small></span>
              <Interruptor checked={on} onChange={(e) => b.poner(k, e.target.checked as never)} aria-label={`Canal ${t}`} />
            </label>);
        })}
      </div>
      <div className="pl-dos">
        <div className="ck-card pl-bloque">
          <Alternar etiqueta="Mensaje" valor={canal} onCambiar={(v) => setCanal(v as Canal)}
            opciones={[{ valor: 'email', etiqueta: 'Correo', icono: 'mail' }, { valor: 'whatsapp', etiqueta: 'WhatsApp', icono: 'message-circle' }, { valor: 'sms', etiqueta: 'SMS', icono: 'smartphone' }]} />
          {canal === 'email' && <>
            <label className="ck-field"><span className="ck-lbl">Asunto</span>
              <input className="ck-input" maxLength={200} value={aj.im_envio_email_asunto} onFocus={foco('im_envio_email_asunto')} onChange={(e) => b.poner('im_envio_email_asunto', e.target.value)} /></label>
            <label className="ck-field" htmlFor="plEnvCuerpo"><span className="ck-lbl">Mensaje</span>{texto('im_envio_email_cuerpo', 9, 3000, 'plEnvCuerpo')}</label>
            <Interruptor etiqueta="Adjuntar el PDF al correo" checked={aj.im_envio_email_pdf} onChange={(e) => b.poner('im_envio_email_pdf', e.target.checked)} />
          </>}
          {canal === 'whatsapp' && <label className="ck-field" htmlFor="plEnvWa"><span className="ck-lbl">Mensaje de WhatsApp <em className="pl-nota">*negrita* como en WhatsApp</em></span>{texto('im_envio_wa_texto', 7, 1000, 'plEnvWa')}</label>}
          {canal === 'sms' && <label className="ck-field" htmlFor="plEnvSms"><span className="ck-lbl">Mensaje SMS</span>{texto('im_envio_sms_texto', 4, 480, 'plEnvSms')}</label>}
          <div className="pl-vars" role="group" aria-label="Insertar variable"><span>Insertar:</span>
            {VARIABLES_ENVIO.map(([v, t]) => <button key={v} type="button" title={t} onMouseDown={(e) => e.preventDefault()} onClick={() => insertar(v)}>{v}</button>)}
            <Boton variante="ghost" tamano="sm" icono="rotate-ccw" onClick={deSiempre}>El de siempre</Boton>
          </div>
          <div className="pl-reglas">
            <Interr aj={aj} b={b} k="im_envio_receta_doble" ico="shield-alert" t="Recetas: doble confirmación" d="Antes de enviar una receta pide confirmar dos veces (destino y medicamentos)" />
            <Interr aj={aj} b={b} k="im_envio_tutor" ico="shield-check" t="Menores: usar el teléfono del tutor" d="Si el paciente es menor y tiene tutor, el envío va a su teléfono" />
          </div>
        </div>
        <aside className="pl-prev" aria-label="Vista previa del mensaje">
          <div className="pl-prev__tit"><Icono n="eye" /> Así le llega <small>datos de ejemplo</small></div>
          <Telefono d={d} aj={aj} canal={canal} />
        </aside>
      </div>
    </section>
  );
}
