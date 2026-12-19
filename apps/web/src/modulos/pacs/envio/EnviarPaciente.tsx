import { Checkbox } from '@/components/ui/checkbox';
import { useEffect, useRef, useState } from 'react';
import type { CanalEnvioPacs, DatosEnvioPacs, RespEnvioPacs } from '@ecovita/shared';
import { Alternar, CampoArea, Boton, Campo, Icono, Modal, Vacio, confirmar, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import { ErrorApi, api } from '@/lib/api';
import * as papi from '../api';
import { confirmarWhatsapp } from './confirmarWhatsapp';
import { ImagenesEnvio } from './ImagenesEnvio';
import { useImagenesEnvio } from './useImagenesEnvio';

/**
 * «Enviar al paciente» (PacsEnvio del CRM, rehecho): correo y teléfono del paciente ya cargados; TODOS sus estudios
 * firmados del mismo día marcados para ir en un solo envío; las imágenes que se elijan (collages, todas o ninguna) a
 * calidad nativa, con su peso antes de enviar y el enlace seguro si pasan del tope (pacs-e1); asunto y mensaje editables.
 */
interface P { id: number; onCerrar: () => void; cambio?: () => void }

export function EnviarPaciente({ id, onCerrar, cambio }: P) {
  const [d, setD] = useState<DatosEnvioPacs | null>(null), [error, setError] = useState('');
  const [canal, setCanal] = useState<CanalEnvioPacs>('email'), [email, setEmail] = useState(''), [tel, setTel] = useState('');
  const [sel, setSel] = useState<number[]>([]), [asunto, setAsunto] = useState(''), [cuerpo, setCuerpo] = useState('');
  const [paso, setPaso] = useState(''), enCurso = useRef(false);
  useEffect(() => {
    api<DatosEnvioPacs>(`/api/pacs/envio?id=${id}`, { cache: 'no-store' }).then((x) => {
      setD(x); setEmail(x.paciente.email); setTel(x.paciente.telefono); setSel(x.estudios.map((e) => e.id)); setAsunto(x.asunto); setCuerpo(x.cuerpo);
      if (!x.paciente.email && x.paciente.telefono) setCanal('whatsapp');
    }).catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [id]);
  const elegidos = d?.estudios.filter((e) => sel.includes(e.id)) ?? [], ya = elegidos.filter((e) => e.entregado);
  const img = useImagenesEnvio(elegidos, d?.modoImagenes ?? 'collages', d?.maxMb ?? 20), conCorreo = canal !== 'whatsapp';

  async function enviar() {
    // BTN-2: un solo envío a la vez (el doble clic mandaba dos correos)
    if (!d || !elegidos.length || enCurso.current) return;
    enCurso.current = true;
    try { await enviarUna(); } finally { enCurso.current = false; }
  }
  async function enviarUna() {
    if (!d) return;
    if (conCorreo && img.bloquea) { toast('warn', 'Las imágenes pasan del tope del correo: quita algunas o mándalas por el enlace seguro.'); return; }
    if (canal !== 'whatsapp' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { toast('warn', 'Escribe un correo válido.'); return; }
    if (ya.length && !(await confirmar({ icon: 'question', title: 'Ya se entregó antes', text: `${ya.map((e) => e.numero).join(', ')} ya se envió. ¿Enviar de nuevo?`, confirmButtonText: 'Enviar de nuevo' })).isConfirmed) return;
    try {
      const adjuntos: { b64: string; nombre: string }[] = [];
      if (canal !== 'whatsapp') {
        const [{ bytesPdf }, { aBase64 }] = await Promise.all([import('../pdf/archivo'), import('../../docmed/pdf/bytes')]);
        for (const [n, e] of elegidos.entries()) { setPaso(`Preparando el PDF ${n + 1} de ${elegidos.length}…`); const r = await bytesPdf(e.id); adjuntos.push({ b64: aBase64(r.bytes), nombre: r.nombre }); }
      }
      setPaso(canal === 'whatsapp' ? 'Enviando…' : 'Enviando el correo…');
      const r = await api<RespEnvioPacs>('/api/pacs/enviar', { method: 'POST', body: JSON.stringify({ estudios: elegidos.map((e) => e.id), canal, email: email.trim(), telefono: tel.trim(),
        adjuntos, ...img.cuerpo(), asunto, cuerpo }) });
      if (r.abrir) window.open(r.abrir, '_blank', 'noopener');
      toast(r.avisos.length ? 'warn' : 'ok', [r.msg, ...r.avisos].join(' · '));
      papi.refrescar(); cambio?.(); onCerrar();
      await confirmarWhatsapp(r.confirmarWhatsapp);
    } catch (e) {
      // pacs-e1: 413 = la API midió y pasa del tope; el mensaje pide quitar imágenes o el enlace seguro (nada se corta solo)
      toast(e instanceof ErrorApi && e.status === 413 ? 'warn' : 'error', e instanceof Error ? e.message : String(e));
    } finally { setPaso(''); }
  }
  const nombre = d ? `${d.paciente.nombre} ${d.paciente.apellido}`.trim() : '';
  return (
    <Modal abierto onCerrar={onCerrar} titulo="Enviar al paciente" subtitulo={nombre || 'Cargando…'} icono="send" tamano="lg"
      pie={<>{paso && <span className="mr-auto inline-flex items-center gap-2 text-sm text-muted-foreground" role="status"><Spinner aria-hidden="true" /> {paso}</span>}
        <Boton variante="ghost" onClick={onCerrar} disabled={!!paso}>Cancelar</Boton>
        <Boton variante="primary" icono="send" ocupado={!!paso} disabled={!d || !elegidos.length || (conCorreo && img.bloquea)} onClick={() => void enviar()}>{elegidos.length > 1 ? `Enviar ${elegidos.length} informes` : 'Enviar informe'}</Boton></>}>
      {error ? <Vacio error icono="circle-x" titulo="No se puede enviar" detalle={error} />
        : !d ? <div className="grid gap-2" aria-busy="true"><Skeleton className="h-10" /><Skeleton className="h-24" /></div> : <div className="grid gap-6">
          <Alternar etiqueta="Canal" valor={canal} onCambiar={(v) => setCanal(v as CanalEnvioPacs)}
            opciones={[{ valor: 'email', etiqueta: 'Correo', icono: 'mail' }, { valor: 'whatsapp', etiqueta: 'WhatsApp', icono: 'message-circle' }, { valor: 'ambos', etiqueta: 'Ambos', icono: 'send' }]} />
          <div className="grid gap-4 sm:grid-cols-2">
            {canal !== 'whatsapp' && <Campo etiqueta="Correo del paciente" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="correo@ejemplo.com"
              ayuda={!d.paciente.email ? 'El paciente no tiene correo registrado: escríbelo.' : undefined} />}
            {canal !== 'email' && <Campo etiqueta="WhatsApp del paciente" type="tel" value={tel} onChange={(e) => setTel(e.target.value)} placeholder="809 000 0000"
              ayuda={`${d.whatsappApi ? 'Se envía por la API de WhatsApp.' : 'Se abre WhatsApp con el mensaje listo.'} Lleva el enlace de verificación, sin datos clínicos.`} />}
          </div>
          <fieldset className="m-0 grid gap-2 border-0 p-0"><legend className="mb-2 text-sm font-semibold">{d.estudios.length > 1 ? `Estudios firmados del mismo día (${d.estudios.length})` : 'Estudio'}</legend>
            {d.estudios.map((e) => { const on = sel.includes(e.id); return (
              <label key={e.id} className={cn('flex min-w-0 cursor-pointer items-center gap-2 rounded-lg border p-2 pointer-coarse:min-h-12', on ? 'border-primary/45 bg-primary/5' : 'border-border')}>
                <Checkbox className="flex-none" checked={on} onCheckedChange={(v) => setSel((s) => v === true ? [...s, e.id] : s.filter((x) => x !== e.id))} />
                <span className="grid min-w-0 flex-1"><b className="text-sm font-semibold">{e.tipo || e.modalidad}</b>
                  <small className="text-xs text-muted-foreground"><span className="ck-code">{e.numero}</span> · {e.collages.length} collage{e.collages.length === 1 ? '' : 's'} · {e.imagenes.length} {e.imagenes.length === 1 ? 'imagen' : 'imágenes'}</small></span>
                {e.entregado && <Insignia tono="ok" icono="check">Enviado</Insignia>}</label>); })}
          </fieldset>
          {conCorreo ? <ImagenesEnvio s={img} maxMb={d.maxMb} /> : <p className="m-0 flex items-start gap-2 text-sm text-muted-foreground [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:flex-none"><Icono n="link" /> Por WhatsApp va solo el enlace seguro: el paciente ve el informe y descarga sus imágenes ahí.</p>}
          {canal !== 'whatsapp' && <details className="group grid gap-4">
            <summary className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-foreground pointer-coarse:min-h-12 [&>svg]:size-4 [&>svg]:text-muted-foreground"><Icono n="mail" /> Asunto y mensaje</summary>
            <div className="mt-4 grid gap-4">
              <Campo etiqueta="Asunto" value={asunto} maxLength={200} onChange={(e) => setAsunto(e.target.value)} />
              <CampoArea etiqueta="Mensaje" rows={6} value={cuerpo} onChange={(e) => setCuerpo(e.target.value)} ayuda="Al final se agrega el enlace para verificar el informe y descargar las imágenes." />
            </div></details>}
        </div>}
    </Modal>
  );
}
