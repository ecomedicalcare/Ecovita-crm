import type { ReactNode } from 'react';
import type { AjustesIm, DatosPlantillasIm } from '@ecovita/shared';
import { Icono } from '@/kit';
import { sumarDias } from '../tipos/Previa';

/** Teléfono de vista previa (cfgIePrev del CRM): correo con asunto y adjunto, burbuja de WhatsApp con *negrita* y SMS con caracteres y partes. */
export type Canal = 'email' | 'whatsapp' | 'sms';
const dmy = (f: string) => f.split('-').reverse().join('/');

/** Variables con los datos de ejemplo (los mismos del CRM). */
export function ejemplo(d: DatosPlantillasIm, aj: AjustesIm): Record<string, string> {
  const hoy = d.muestra.fecha_emision, base = location.origin;
  return { '{nombre}': 'Juan', '{paciente}': 'Juan Ejemplo Rosario', '{titulo}': 'Orden de Laboratorio', '{numero}': `OLB-${d.anio}-0001`, '{fecha}': dmy(hoy),
    '{vence}': dmy(sumarDias(hoy, aj.indicacion_vigencia_dias)), '{medico}': 'Dra. Ana Pérez', '{centro}': d.clinica, '{telefono_centro}': d.telefono,
    '{enlace}': `${base}/validar/indicacion?token=…&descargar=1`, '{validar}': `${base}/validar/indicacion?token=…` };
}
export const reemplazar = (t: string, v: Record<string, string>) => Object.entries(v).reduce((s, [k, x]) => s.split(k).join(x), t);

/** Texto con enlaces subrayados, saltos de línea y (WhatsApp) *negrita*. */
function rico(t: string, negrita: boolean): ReactNode[] {
  return t.split('\n').flatMap((linea, i) => {
    const partes = linea.split(/(https?:\/\/\S+|\*[^*\n]+\*)/g).map((p, j) => {
      if (/^https?:\/\//.test(p)) return <u key={j}>{p}</u>;
      if (negrita && /^\*[^*]+\*$/.test(p)) return <b key={j}>{p.slice(1, -1)}</b>;
      return p;
    });
    return i ? [<br key={`b${i}`} />, ...partes] : partes;
  });
}

export function Telefono({ d, aj, canal }: { d: DatosPlantillasIm; aj: AjustesIm; canal: Canal }) {
  const v = ejemplo(d, aj), hora = new Date().toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' });
  const sms = reemplazar(aj.im_envio_sms_texto, v), partes = Math.ceil(sms.length / 160) || 1;
  const on = canal === 'email' ? aj.im_envio_email_on : canal === 'whatsapp' ? aj.im_envio_wa_on : aj.im_envio_sms_on;
  return (
    <div className="pl-tel">
      <div className="pl-tel__top">{canal === 'email' ? 'Correo' : canal === 'whatsapp' ? 'WhatsApp' : 'Mensajes'}</div>
      <div className={`pl-tel__body is-${canal}`}>
        {!on && <div className="pl-tel__off"><Icono n="eye-off" /> Canal apagado: no aparece al enviar</div>}
        {canal === 'email' && <>
          <div className="pl-mail__de"><b>{d.clinica}</b><small>para juan@correo.com</small></div>
          <div className="pl-mail__as">{reemplazar(aj.im_envio_email_asunto, v)}</div>
          <div className="pl-mail__cuerpo">{rico(reemplazar(aj.im_envio_email_cuerpo, v), false)}</div>
          {aj.im_envio_email_pdf && <div className="pl-mail__adj"><Icono n="file-text" /> {v['{numero}']}.pdf</div>}
        </>}
        {canal === 'whatsapp' && <div className="pl-bur">{rico(reemplazar(aj.im_envio_wa_texto, v), true)}<small>{hora} ✓✓</small></div>}
        {canal === 'sms' && <><div className="pl-bur">{rico(sms, false)}</div><small className="pl-sms-n">{sms.length} caracteres{partes > 1 ? ` · ${partes} mensajes` : ''}</small></>}
      </div>
    </div>
  );
}
