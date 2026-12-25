import { useEffect, useRef, useState } from 'react';
import { Alternar, Boton, Campo, CampoArea, Cargando, Icono, Modal, Rotulo, Vacio, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { GrupoOpciones, Opcion } from '@/components/ecognia/Chips';
import { useConsulta } from '@/lib/consulta';
import { claveForm, leerForm } from '../form/api';
import type { TipoPdf } from '../pdf/archivo';
import { APOYO } from '../clases';
import { correosOk } from '../util';
import { claveTextoCorreo, enviarCorreo, enviarWhatsapp, leerTextoCorreo } from './api';

/**
 * Enviar una evaluación firmada al paciente: por correo con el expediente y/o el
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
  const listo = canal === 'whatsapp' ? !!dest.trim() : correosOk(dest, 1) && docs.length > 0;
  return (
    <Modal abierto onCerrar={cerrar} titulo="Enviar la evaluación" icono="send" subtitulo={d ? `${d.codigo} · ${nombre}` : 'Cargando…'}
      pie={<><Boton variante="ghost" onClick={cerrar}>Cancelar</Boton>
        <Boton variante="primary" icono={canal === 'correo' ? 'mail' : 'message-circle'} ocupado={ocupado} disabled={!listo || !d} onClick={() => void enviar()}>{canal === 'correo' ? 'Enviar correo' : 'Enviar por WhatsApp'}</Boton></>}>
      {!d && error ? <Vacio icono="triangle-alert" error titulo="No se pudo abrir la evaluación" detalle={error} extra={<Boton variante="soft" onClick={recargar}>Reintentar</Boton>} /> : !d ? <Cargando n={2} /> : d.estado !== 'finalizado' ? (
        <Aviso tono="aviso" icono="lock">Solo se envían evaluaciones firmadas («Completar y firmar»).</Aviso>) : (
        <div className="flex flex-col gap-6">
          <Alternar className="self-start" etiqueta="Canal" valor={canal} onCambiar={(v) => setCanal(v as 'correo' | 'whatsapp')}
            opciones={[{ valor: 'correo', etiqueta: 'Correo', icono: 'mail' }, { valor: 'whatsapp', etiqueta: 'WhatsApp', icono: 'message-circle' }]} />
          <Campo key={canal} etiqueta={canal === 'correo' ? 'Correo del paciente' : 'Teléfono del paciente'} type={canal === 'correo' ? 'email' : 'tel'} obligatorio
            value={dest} onChange={(e) => setDest(e.target.value)} placeholder={canal === 'correo' ? 'correo@ejemplo.com' : '809 000 0000'} />
          {canal === 'correo' ? <>
            <div className="grid gap-1.5"><Rotulo>Adjuntar</Rotulo>
              <GrupoOpciones etiqueta="Documentos que se adjuntan" multiple columnas={2} className="max-sm:grid-cols-1">
                {([['expediente', 'Expediente completo', 'file-text'], ['aptitud', 'Certificado de aptitud', 'badge-check']] as const).map(([t, l, ico]) => (
                  <Opcion key={t} multiple icono={ico} seleccionado={docs.includes(t)} onClick={() => alternar(t)}>{l}</Opcion>))}
              </GrupoOpciones></div>
            <div className="grid gap-4"><Campo etiqueta="Asunto" value={asunto} maxLength={200} onChange={(e) => setAsunto(e.target.value)} />
            <CampoArea etiqueta="Mensaje" rows={6} value={cuerpo} maxLength={8000} onChange={(e) => setCuerpo(e.target.value)} /></div>
          </> : <p className={APOYO}><Icono n="shield-check" /> Va el enlace de verificación del QR: confirma la evaluación y su aptitud, sin datos clínicos.</p>}
        </div>)}
    </Modal>
  );
}
