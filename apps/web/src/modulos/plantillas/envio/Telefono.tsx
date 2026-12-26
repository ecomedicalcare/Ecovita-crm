import type { ReactNode } from 'react';
import type { AjustesIm, DatosPlantillasIm } from '@ecovita/shared';
import { Icono } from '@/kit';
import { cn } from '@/lib/utils';
import { sumarDias } from '../tipos/Previa';

/** Teléfono de vista previa (cfgIePrev del CRM): correo con asunto y adjunto, burbuja de WhatsApp con *negrita* y SMS con caracteres y partes. */
export type Canal = 'email' | 'whatsapp' | 'sms';
/** Burbuja del chat con la hora debajo, a la derecha. */
const BURBUJA = 'max-w-11/12 rounded-lg p-4 wrap-break-word shadow-xs';
const HORA = 'mt-2 block text-right text-xs text-burbuja-hora';
const dmy = (f: string) => f.split('-').reverse().join('/');

/** Variables con los datos de ejemplo (los mismos del CRM). */
export function ejemplo(d: DatosPlantillasIm, aj: AjustesIm): Record<string, string> {
  const hoy = d.muestra.fecha_emision, base = location.origin;
  return { '{nombre}': 'Juan', '{paciente}': 'Juan Ejemplo Rosario', '{titulo}': 'Orden de Laboratorio', '{numero}': `OLB-${d.anio}-0001`, '{fecha}': dmy(hoy),
    '{vence}': dmy(sumarDias(hoy, aj.indicacion_vigencia_dias)), '{medico}': 'Dra. Ana Pérez', '{centro}': d.clinica, '{telefono_centro}': d.telefono,
    '{enlace}': `${base}/validar/IN-…?descargar=1`, '{validar}': `${base}/validar/IN-…` };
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
    <div className="mx-auto w-full max-w-sm rounded-3xl bg-telefono p-2 shadow-telefono">
      <div className="px-4 pt-1 pb-2 text-center text-xs font-bold text-telefono-texto">{canal === 'email' ? 'Correo' : canal === 'whatsapp' ? 'WhatsApp' : 'Mensajes'}</div>
      <div className={cn('scroll-oculto max-h-112 min-h-72 overflow-auto rounded-2xl p-4 text-sm leading-snug text-pantalla-texto', canal === 'whatsapp' ? 'bg-chat-whatsapp' : canal === 'sms' ? 'bg-papel' : 'bg-pantalla')}>
        {!on && <div className="mb-2 flex items-center gap-1 rounded-md bg-aviso/20 p-2 text-xs font-semibold text-aviso-texto [&>svg]:size-3.5"><Icono n="eye-off" /> Canal apagado: no aparece al enviar</div>}
        {canal === 'email' && <>
          <div className="flex flex-col [&>small]:text-xs [&>small]:text-pantalla-gris"><b>{d.clinica}</b><small>para juan@correo.com</small></div>
          <div className="my-2 font-bold">{reemplazar(aj.im_envio_email_asunto, v)}</div>
          <div className="wrap-break-word">{rico(reemplazar(aj.im_envio_email_cuerpo, v), false)}</div>
          {aj.im_envio_email_pdf && <div className="mt-2 inline-flex items-center gap-1 rounded-md bg-pantalla-suave p-2 text-xs font-semibold [&>svg]:size-3.5"><Icono n="file-text" /> {v['{numero}']}.pdf</div>}
        </>}
        {canal === 'whatsapp' && <div className={cn(BURBUJA, 'ml-auto rounded-tr-xs bg-burbuja-whatsapp text-burbuja-texto')}>{rico(reemplazar(aj.im_envio_wa_texto, v), true)}<small className={HORA}>{hora} ✓✓</small></div>}
        {canal === 'sms' && <><div className={cn(BURBUJA, 'rounded-tl-xs bg-pantalla-suave')}>{rico(sms, false)}</div><small className="mt-2 block text-xs text-pantalla-gris">{sms.length} caracteres{partes > 1 ? ` · ${partes} mensajes` : ''}</small></>}
      </div>
    </div>
  );
}
