import { useRef } from 'react';
import { AVISO_DEF, EJEMPLO_AVISO, MOMENTOS, type ClaveCorreo } from '@ecovita/shared';
import { Boton, Campo, CampoArea, CampoNumero, Icono, PestanasGoo } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { Tarjeta } from '../empresa/piezas';
import type { Seccion } from '../secciones/useSeccion';
import { EnlaceCorreos } from '@/modulos/plantillas/correos/EnlaceCorreos';
import { CAMPOS, RES_MAL } from '../clases';
import { ENLACE } from './clases';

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
      {apagado && <p className={RES_MAL}><Icono n="bell-off" /><span>Este momento está inactivo: el correo no se envía. <button type="button" className={ENLACE} onClick={() => s.poner(m.k, true)}>Activarlo</button></span></p>}
      {EN_PLANTILLAS[m.k] ? (
        <EnlaceCorreos correo={EN_PLANTILLAS[m.k]!} texto="Este aviso, con su WhatsApp y su SMS, se edita en Plantillas › Correos › Agenda." />
      ) : (
      <div className="grid min-w-0 grid-cols-1 items-start gap-6 xl:grid-cols-cfg-correo">
        <div className="flex min-w-0 flex-col gap-4">
          <Campo etiqueta="Asunto" maxLength={200} value={asunto} placeholder={AVISO_DEF[m.asunto]}
            onFocus={(e) => { ref.current = e.currentTarget; }} onChange={(e) => s.poner(m.asunto, e.target.value)} />
          <CampoArea etiqueta="Mensaje" rows={9} maxLength={4000} value={cuerpo} placeholder={AVISO_DEF[m.cuerpo]}
            onFocus={(e) => { ref.current = e.currentTarget; }} onChange={(e) => s.poner(m.cuerpo, e.target.value)} />
          {m.k === 'send_encuesta' && <div className={CAMPOS}>
            <Campo etiqueta="Enlace de la encuesta" ayuda={<>Va en {'{enlace}'}.</>} type="url" maxLength={300} value={s.b<string>('encuesta_url') ?? ''} placeholder="https://forms.gle/…" onChange={(e) => s.poner('encuesta_url', e.target.value)} />
            <CampoNumero etiqueta="Enviar a las" unidad="horas" ayuda="Después de completar la cita." min={1} max={168} valor={s.b<number>('encuesta_horas')} onCambiar={(v) => s.poner('encuesta_horas', Math.max(1, Math.min(168, Math.round(Number(v)) || 1)))} />
          </div>}
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span>Insertar:</span>{m.vars.map((v) => <Chip key={v} className="font-mono" onMouseDown={(e) => e.preventDefault()} onClick={() => insertar(v)}>{`{${v}}`}</Chip>)}</div>
          <div className="flex flex-wrap gap-2">{(asunto || cuerpo) && <Boton variante="ghost" tamano="sm" icono="rotate-ccw" onClick={() => { s.poner(m.asunto, ''); s.poner(m.cuerpo, ''); }}>Volver al de siempre</Boton>}
            {!cuerpo && <Boton variante="ghost" tamano="sm" icono="pencil" onClick={() => s.poner(m.cuerpo, AVISO_DEF[m.cuerpo] ?? '')}>Editar a partir del de siempre</Boton>}</div>
        </div>
        <figure className="m-0 flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-papel text-papel-texto shadow-hoja xl:sticky xl:top-20" aria-label="Vista previa del correo">
          <div className="flex items-center gap-2 border-b border-papel-linea px-3 py-3 text-xs [&_small]:text-2xs [&_small]:text-papel-tenue"><span className="grid size-8 flex-none place-items-center rounded-full bg-correo font-extrabold text-white">{info.remitente.slice(0, 1).toUpperCase()}</span>
            <span className="flex min-w-0 flex-1 flex-col"><b>{info.remitente}</b><small>{info.correo || 'avisos@clinica.com'} · para {EJEMPLO_AVISO.nombre}</small></span><small>9:41</small></div>
          <div className="px-3 py-2 text-sm font-extrabold wrap-anywhere text-cfg-oscuro">{vAs}</div>
          <div className="px-3 pb-3">
            <div className="rounded-t-lg bg-linear-135 from-correo to-correo-fin p-4 text-center text-base font-extrabold text-white">{m.t}</div>
            <div className="rounded-b-lg bg-correo-hoja p-4 text-sm [&>p]:m-0 [&>p]:mb-2 [&>small]:mt-3 [&>small]:block [&>small]:text-center [&>small]:text-2xs [&>small]:text-papel-tenue"><p>{m.k === 'send_noshow' ? 'Estimado/a' : 'Hola,'} <b>{EJEMPLO_AVISO.nombre}</b></p><div className="rounded-md border-l-4 border-correo bg-papel p-3 wrap-anywhere whitespace-pre-line text-correo-texto">{vCu}</div>
              <small>Este es un correo automático, por favor no responda.</small></div>
          </div>
          <figcaption className="border-t border-dashed border-papel-linea p-1.5 text-center text-2xs text-papel-tenue">Vista previa con datos de ejemplo</figcaption>
        </figure>
      </div>
      )}
    </Tarjeta>
  );
}
