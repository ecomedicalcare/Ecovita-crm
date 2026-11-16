import { useEffect, useState } from 'react';
import { Boton, Icono } from '@/kit';

/**
 * Plantillas de los avisos (Configuración › Notificaciones › Plantillas del CRM): asunto y mensaje de cada correo, texto
 * de cada SMS y el mensaje de WhatsApp. Vacío = el texto de siempre. Se edita una a la vez.
 */
const LISTA: { id: string; nombre: string; asunto?: string; cuerpo: string; vars: string }[] = [
  { id: 'confirm', nombre: 'Correo · cita confirmada', asunto: 'confirm_email_subject', cuerpo: 'confirm_email_template', vars: '{nombre} {estudio} {fecha} {hora}' },
  { id: 'reminder', nombre: 'Correo · recordatorio', asunto: 'reminder_email_subject', cuerpo: 'reminder_email_template', vars: '{nombre} {estudio} {fecha} {hora} {etiqueta}' },
  { id: 'cancel', nombre: 'Correo · cita cancelada', asunto: 'cancel_email_subject', cuerpo: 'cancel_email_template', vars: '{nombre} {estudio} {fecha} {hora}' },
  { id: 'thanks', nombre: 'Correo · gracias por su visita', asunto: 'thank_you_email_subject', cuerpo: 'thank_you_email_template', vars: '{nombre} {estudio} {fecha} {hora}' },
  { id: 'noshow', nombre: 'Correo · no se presentó', asunto: 'noshow_email_subject', cuerpo: 'noshow_email_template', vars: '{nombre} {estudio} {fecha} {hora} {clinica} {telefono}' },
  { id: 'sms1', nombre: 'SMS · cita confirmada', cuerpo: 'sms_confirm_template', vars: '{nombre} {estudio} {fecha} {hora}' },
  { id: 'sms2', nombre: 'SMS · cita cancelada', cuerpo: 'sms_cancel_template', vars: '{nombre} {estudio} {fecha} {hora}' },
  { id: 'sms3', nombre: 'SMS · gracias por su visita', cuerpo: 'sms_complete_template', vars: '{nombre} {estudio} {fecha} {hora}' },
  { id: 'wa', nombre: 'WhatsApp · recordatorio', cuerpo: 'whatsapp_template_message', vars: '{nombre} {estudio} {fecha} {hora} {medico}' },
];
interface Props { textos: Record<string, string>; puede: boolean; ocupado: boolean; guardar: (t: Record<string, string>) => Promise<void> }

export function Plantillas({ textos, puede, ocupado, guardar }: Props) {
  const [sel, setSel] = useState(LISTA[0]!.id);
  const p = LISTA.find((x) => x.id === sel)!;
  const [asunto, setAsunto] = useState('');
  const [cuerpo, setCuerpo] = useState('');
  useEffect(() => { setAsunto(p.asunto ? textos[p.asunto] ?? '' : ''); setCuerpo(textos[p.cuerpo] ?? ''); }, [p, textos]);
  const sms = p.cuerpo.startsWith('sms_');
  return (
    <section className="ag-avi__sec ag-avi__plant">
      <select className="ck-select" aria-label="Plantilla" value={sel} onChange={(e) => setSel(e.target.value)}>
        {LISTA.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
      </select>
      {p.asunto && <label className="ck-field"><span className="ck-label">Asunto</span>
        <input className="ck-input" maxLength={200} disabled={!puede} placeholder="Vacío = el asunto de siempre" value={asunto} onChange={(e) => setAsunto(e.target.value)} /></label>}
      <label className="ck-field"><span className="ck-label">Mensaje {sms && <small className="ck-muted">· {cuerpo.length}/480</small>}</span>
        <textarea className="ck-textarea" rows={sms ? 3 : 8} maxLength={sms ? 480 : 4000} disabled={!puede} placeholder="Vacío = el texto de siempre" value={cuerpo} onChange={(e) => setCuerpo(e.target.value)} /></label>
      <p className="ck-hint"><Icono n="braces" /> Variables: {p.vars}</p>
      {puede && <div className="ag-avi__acts"><Boton variante="primary" tamano="sm" icono="check" ocupado={ocupado}
        onClick={() => void guardar({ ...(p.asunto ? { [p.asunto]: asunto } : {}), [p.cuerpo]: cuerpo })}>Guardar plantilla</Boton></div>}
    </section>
  );
}
