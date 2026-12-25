import { useEffect, useRef, useState } from 'react';
import { Alternar, Boton, Icono, Modal, Vacio, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { claveForm, leerForm } from '../form/api';
import type { TipoPdf } from '../pdf/archivo';
import { claveTextoCorreo, enviarCorreo, enviarWhatsapp, leerTextoCorreo } from './api';

/**
 * Enviar una evaluación firmada al paciente (enviar_email del CRM, más WhatsApp): por correo con el expediente y/o el
 * certificado de aptitud adjuntos (asunto y mensaje editables) o por WhatsApp con el enlace de verificación del QR, que
 * no lleva datos clínicos. Si no hay API de WhatsApp, se abre WhatsApp con el mensaje listo.
 */
export function ModalEnviar({ id, cerrar }: { id: number; cerrar: () => void }) {
  const k = claveForm(id, 0, false);
  const { datos: d, error, recargar } = useConsulta(k, () => leerForm(k));
  const kt = claveTextoCorreo(id), { datos: texto } = useConsulta(kt, () => leerTextoCorreo(kt));
  const [canal, setCanal] = useState<'correo' | 'whatsapp'>('correo');
  const [dest, setDest] = useState('');
  const [docs, setDocs] = useState<TipoPdf[]>(['expediente']);
  const [asunto, setAsunto] = useState('');
  const [cuerpo, setCuerpo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const p = d?.paciente, nombre = p ? `${p.nombre} ${p.apellido}`.trim() : '';
  // Se llena una vez por canal: al volver a la pestaña los datos se piden de nuevo y no deben cambiar el destino escrito
  const lleno = useRef('');
  useEffect(() => {
    if (!p || lleno.current === canal) return;
    lleno.current = canal;
    setDest(canal === 'correo' ? p.email : p.telefono);
  }, [p, canal]);
  // doc-5c (C2): abre con el texto de Plantillas › Correos ya lleno; se puede cambiar en este envío
  const conTexto = useRef(false);
  useEffect(() => {
    if (!texto || conTexto.current) return;
    conTexto.current = true; setAsunto(texto.asunto); setCuerpo(texto.cuerpo);
  }, [texto]);
  const alternar = (t: TipoPdf) => setDocs((a) => (a.includes(t) ? a.filter((x) => x !== t) : [...a, t]));
  const enviar = async () => {
    // La ventana se abre con el toque: si se espera la respuesta, el celular la bloquea y no abre nada
    const w = canal === 'whatsapp' ? window.open('', '_blank') : null;
    setOcupado(true);
    try {
      if (canal === 'correo') { toast('info', 'Preparando el PDF…'); toast('ok', (await enviarCorreo(id, dest.trim(), docs, asunto, cuerpo)).msg); }
      else { const r = await enviarWhatsapp(id, dest.trim()); 
        if (r.abrir && !w) throw new Error('El navegador bloqueó la ventana. Permite las ventanas emergentes para este sitio.');
        if (r.abrir && w) { w.opener = null; w.location.href = r.abrir; } else w?.close();
        toast('ok', r.msg); }
      cerrar();
    } catch (e) { w?.close(); toast('error', (e as Error).message || 'No se pudo enviar.'); } finally { setOcupado(false); }
  };
  const listo = !!dest.trim() && (canal === 'whatsapp' || docs.length > 0);
  return (
    <Modal abierto onCerrar={cerrar} titulo="Enviar la evaluación" icono="send" subtitulo={d ? `${d.codigo} · ${nombre}` : 'Cargando…'}
      pie={<div className="ck-modal__foot-r"><Boton variante="ghost" onClick={cerrar}>Cancelar</Boton>
        <Boton variante="primary" icono={canal === 'correo' ? 'mail' : 'message-circle'} ocupado={ocupado} disabled={!listo || !d} onClick={() => void enviar()}>{canal === 'correo' ? 'Enviar correo' : 'Enviar por WhatsApp'}</Boton></div>}>
      {!d && error ? <Vacio icono="triangle-alert" error titulo="No se pudo abrir la evaluación" detalle={error} extra={<Boton variante="soft" onClick={recargar}>Reintentar</Boton>} /> : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div> : d.estado !== 'finalizado' ? (
        <p className="ev-env__aviso"><Icono n="lock" /> Solo se envían evaluaciones firmadas («Completar y firmar»).</p>) : (
        <div className="ev-env ck-apilado">
          <Alternar etiqueta="Canal" valor={canal} onCambiar={(v) => setCanal(v as 'correo' | 'whatsapp')}
            opciones={[{ valor: 'correo', etiqueta: 'Correo', icono: 'mail' }, { valor: 'whatsapp', etiqueta: 'WhatsApp', icono: 'message-circle' }]} />
          <label className="ck-field"><span className="ck-label">{canal === 'correo' ? 'Correo del paciente' : 'Teléfono del paciente'}</span>
            <input className="ck-input" type={canal === 'correo' ? 'email' : 'tel'} value={dest} onChange={(e) => setDest(e.target.value)} placeholder={canal === 'correo' ? 'correo@ejemplo.com' : '809 000 0000'} /></label>
          {canal === 'correo' ? <>
            <div className="ck-field"><span className="ck-label">Adjuntar</span>
              <div className="ev-env__docs">
                {([['expediente', 'Expediente completo', 'file-text'], ['aptitud', 'Certificado de aptitud', 'badge-check']] as const).map(([t, l, ico]) => (
                  <label key={t} className={`ev-mop${docs.includes(t) ? ' is-on' : ''}`}><input type="checkbox" checked={docs.includes(t)} onChange={() => alternar(t)} /><span><Icono n={ico} /> {l}</span></label>))}
              </div></div>
            <label className="ck-field"><span className="ck-label">Asunto</span><input className="ck-input" value={asunto} maxLength={200} onChange={(e) => setAsunto(e.target.value)} /></label>
            <label className="ck-field"><span className="ck-label">Mensaje</span><textarea className="ck-input" rows={6} value={cuerpo} maxLength={8000} onChange={(e) => setCuerpo(e.target.value)} /></label>
          </> : <p className="ck-hint"><Icono n="shield-check" /> Va el enlace de verificación del QR: confirma la evaluación y su aptitud, sin datos clínicos.</p>}
        </div>)}
    </Modal>
  );
}
