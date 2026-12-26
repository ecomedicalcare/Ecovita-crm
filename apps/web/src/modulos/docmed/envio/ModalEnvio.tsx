import { useEffect, useState } from 'react';
import type { CanalEnvio, DatosEnvio, PdfDoc, RespEnvio } from '@ecovita/shared';
import { Alternar, Boton, Cargando, Icono, Modal, clasesBoton, confirmar, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { AVISO, SIMBOLO_LLENO, SUB, conK } from '../clases';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';
import { abrirTicket } from '../pdf/recibo';
import { CANAL, hace } from './util';
import { copiarTexto } from '@/lib/portapapeles';

/**
 * «Enviar al paciente» (Im.Envio de indicaciones.js): correo con el PDF adjunto, WhatsApp o SMS, con la vista previa
 * del mensaje tal como llega, el destino editable (teléfono del tutor si es menor), doble confirmación de recetas,
 * copiar el enlace de descarga, la verificación (QR), el recibo QR y los envíos anteriores.
 */
const B = '/api/docmed/';
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function ModalEnvio({ id, onCerrar }: { id: number | null; onCerrar: () => void }) {
  const [j, setJ] = useState<DatosEnvio | null>(null);
  const [canal, setCanal] = useState<CanalEnvio>('email');
  const [dest, setDest] = useState<Record<CanalEnvio, string>>({ email: '', whatsapp: '', sms: '' });
  const [ocupado, setOcupado] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setJ(null);
    api<DatosEnvio>(`${B}envio_datos?id=${id}`, { cache: 'no-store' }).then((d) => {
      setJ(d);
      setDest({ email: d.paciente.email, whatsapp: d.paciente.telefono, sms: d.paciente.telefono });
      setCanal((Object.keys(CANAL) as CanalEnvio[]).find((k) => d.canales[k].on) ?? 'email');
    }).catch((e: Error) => { toast('error', e.message); onCerrar(); });
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const d = j?.doc, p = j?.paciente;
  const canales = j ? (Object.keys(CANAL) as CanalEnvio[]).filter((k) => j.canales[k].on) : [];
  const bloq = !d ? '' : d.estado === 'anulada' ? 'Este documento está anulado.' : d.vig.estado === 'vencida' ? 'Este documento está vencido: el enlace ya no funciona. Usa «Repetir con la fecha de hoy».' : '';

  const copiar = async () => { try { await copiarTexto(j!.enlace); toast('ok', 'Enlace de descarga copiado. Funciona mientras el documento esté vigente.'); } catch { toast('error', 'No se pudo copiar.'); } };

  const mandar = async () => {
    if (!j || !d) return;
    const destino = dest[canal].trim();
    if (!destino) return void toast('warn', canal === 'email' ? 'Escribe el correo del paciente.' : 'Escribe el teléfono del paciente.');
    let confirmarN = 1;
    if (d.receta && j.doble) { // Recetas: doble confirmación (Configuraciones › Indicación médica › Enviar al paciente)
      const p1 = await confirmar({ icon: 'warning', title: 'Vas a enviar una receta médica', confirmButtonText: 'Sí, continuar', confirmButtonColor: '#e11d48',
        html: `<div class="text-left text-sm"><p>Por <b>${CANAL[canal].txt}</b> a <b>${esc(destino)}</b>.</p>${d.meds.length ? `<ul class="my-2 pl-5">${d.meds.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}${d.controlado ? '<p class="font-semibold text-destructive-texto">⚠ Contiene medicamentos controlados.</p>' : ''}</div>` });
      if (!p1.isConfirmed) return;
      const p2 = await confirmar({ icon: 'question', title: 'Confirma por segunda vez', confirmButtonText: 'Enviar receta', confirmButtonColor: '#e11d48', input: 'checkbox', inputValue: 0,
        inputPlaceholder: `Verifiqué que ${destino} es del paciente${p?.tutor ? ' o de su tutor' : ''}`, inputValidator: (v: unknown) => (v ? undefined : 'Marca la casilla para confirmar.') });
      if (!p2.isConfirmed) return;
      confirmarN = 2;
    }
    let pdf = '';
    try {
      if (canal === 'email' && j.pdf_adjunto) {
        setOcupado('Preparando el PDF…');
        const [{ pdfBytes, aBase64 }, doc] = await Promise.all([import('../pdf/bytes'), api<PdfDoc>(`${B}pdf?id=${d.id}&contar=0`, { cache: 'no-store' })]);
        pdf = aBase64(await pdfBytes([doc]));
      }
      setOcupado('Enviando…');
      const r = await api<RespEnvio>(`${B}enviar`, { method: 'POST', body: JSON.stringify({ id: d.id, canal, destino, confirmar: confirmarN, pdf }) });
      if (r.abrir) window.open(r.abrir, '_blank', 'noopener');
      toast('ok', r.msg);
      invalidar(B);
      onCerrar();
    } catch (e) { toast('error', e instanceof Error ? e.message : 'No se pudo enviar.'); }
    finally { setOcupado(null); }
  };

  return (
    <Modal abierto={!!id} onCerrar={onCerrar} titulo="Enviar al paciente" icono="send" tamano="lg" acento={d?.color}
      pie={<><Boton variante="ghost" onClick={onCerrar}>Cerrar</Boton>
        {!!canales.length && !bloq && <Boton variante="primary" icono="send" ocupado={!!ocupado} onClick={() => void mandar()}>{ocupado ?? 'Enviar'}</Boton>}</>}>
      {!j || !d || !p ? <Cargando n={2} /> : (
        <div className="grid min-w-0 gap-4">
          <div className="flex items-center gap-4 rounded-lg border border-border bg-k/8 p-4 max-sm:flex-wrap" style={conK(d.color)}><span className={SIMBOLO_LLENO} aria-hidden="true">{d.simbolo}</span>
            <div className="grid min-w-0 flex-1"><b>{d.titulo}</b><small className={cn(SUB, 'truncate')}><code className="font-mono font-bold text-foreground">{d.numero}</code> · {p.nombre}</small></div>
            {d.receta && <Insignia tono={d.controlado ? 'peligro' : 'neutro'} icono="pill" className="flex-none">Receta{d.controlado ? ' · controlado' : ''}</Insignia>}</div>
          {p.menor && p.tutor && <p className={cn(AVISO, 'bg-info/10')}><Icono n="shield-check" /> Menor de edad: se usa el teléfono de su tutor, <b>{p.tutor.nombre}</b>{p.tutor.parentesco ? ` (${p.tutor.parentesco.toLowerCase()})` : ''}.</p>}
          {bloq && <p className={cn(AVISO, 'bg-destructive/10 font-semibold text-destructive-texto')}><Icono n="ban" /> {bloq}</p>}
          {canales.length ? <>
            <Alternar etiqueta="Canal" valor={canal} onCambiar={(v) => setCanal(v as CanalEnvio)} opciones={canales.map((k) => ({ valor: k, etiqueta: CANAL[k].txt, icono: CANAL[k].ico }))} />
            <Panel j={j} canal={canal} valor={dest[canal]} onValor={(v) => setDest((x) => ({ ...x, [canal]: v }))} />
          </> : <p className={cn(AVISO, 'p-0 text-aviso-texto')}><Icono n="triangle-alert" /> Todos los canales están apagados en Configuraciones › Indicación médica.</p>}
          <div className="flex flex-wrap gap-2">
            <Boton variante="ghost" tamano="sm" icono="copy" onClick={() => void copiar()}>Copiar enlace</Boton>
            <a href={j.validar} target="_blank" rel="noopener noreferrer" className={clasesBoton('ghost', 'sm')}><Icono n="shield-check" /> Verificación (QR)</a>
            <Boton variante="ghost" tamano="sm" icono="qr-code" onClick={() => void abrirTicket('indicacion', d.id)}>Ticket de acceso</Boton>
          </div>
          {j.historial.length > 0 && <details><summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-muted-foreground [&::-webkit-details-marker]:hidden [&>svg]:size-4"><Icono n="history" /> Envíos anteriores ({j.historial.length})</summary>
            <ul className="mt-2 grid list-none gap-1 p-0">{j.historial.map((h, i) => <li key={i} className={cn('flex flex-wrap items-center gap-1 rounded-md bg-muted p-2 text-sm [&>svg]:size-3.5', h.estado === 'ok' ? '[&>svg]:text-primary' : 'text-destructive-texto')}><Icono n={CANAL[h.canal]?.ico ?? 'send'} /> <b>{h.destino}</b>
              <small className={SUB}>{hace(h.creado_en)}{h.por ? ` · ${h.por}` : ''}{h.estado === 'ok' ? '' : ` · ${h.detalle ?? 'error'}`}</small></li>)}</ul></details>}
        </div>
      )}
    </Modal>
  );
}

/** Destino + nota + vista previa del mensaje como llega (correo, burbuja de WhatsApp o de SMS). */
function Panel({ j, canal, valor, onValor }: { j: DatosEnvio; canal: CanalEnvio; valor: string; onValor: (v: string) => void }) {
  const c = j.canales[canal], m = j.mensajes, C = CANAL[canal];
  const listo = canal === 'whatsapp' || c.listo;
  const n = m.sms.length, partes = Math.ceil(n / 160) || 1;
  const nota = canal === 'email' ? (c.listo ? (j.pdf_adjunto ? 'Se envía con el PDF adjunto y el enlace.' : 'Se envía con el enlace de descarga.') : 'Falta configurar el correo en Configuraciones › Notificaciones.')
    : canal === 'whatsapp' ? (j.canales.whatsapp.api ? 'Se envía directo por la API de WhatsApp.' : 'Se abre WhatsApp con el mensaje listo: solo pulsa enviar.')
      : c.listo ? `Se envía por Twilio · ${n} caracteres${partes > 1 ? ` (${partes} SMS)` : ''}.` : 'Twilio no está configurado: se abre la app de mensajes del teléfono con el texto listo.';
  const hora = new Date().toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' });
  return (
    <section className="grid gap-2" style={conK(C.col)}>
      <label className="flex items-center gap-2 rounded-md border border-border bg-muted pl-3 focus-within:border-k focus-within:ring-3 focus-within:ring-k/20 [&>svg]:size-4 [&>svg]:flex-none [&>svg]:text-k"><Icono n={C.ico} /><input className="min-h-11 min-w-0 flex-1 border-0 bg-transparent px-2 text-sm text-foreground outline-none" type={canal === 'email' ? 'email' : 'tel'} value={valor} onChange={(e) => onValor(e.target.value)}
        placeholder={canal === 'email' ? 'correo@ejemplo.com' : '809-000-0000'} autoComplete="off" aria-label={canal === 'email' ? 'Correo del paciente' : 'Teléfono del paciente'} /></label>
      <p className={cn(AVISO, 'p-0', listo ? 'text-muted-foreground' : 'text-aviso-texto')}><Icono n={listo ? 'info' : 'triangle-alert'} /> {nota}</p>
      {canal === 'email' ? (
        <div className="overflow-hidden rounded-lg border border-border bg-card"><div className="grid border-b border-border bg-muted px-4 py-2"><small className="text-xs tracking-wider text-muted-foreground uppercase">Asunto</small><b>{m.asunto}</b></div>
          <div className="scroll-oculto max-h-60 overflow-auto border-l-3 border-k p-4 text-sm leading-relaxed wrap-anywhere whitespace-pre-line" style={conK(j.doc.color)}>{m.email}</div>
          {j.pdf_adjunto && <div className="mx-4 mb-4 flex w-fit items-center gap-2 rounded-md border border-dashed border-border px-2 py-1 text-xs font-semibold [&>svg]:size-4 [&>svg]:text-destructive"><Icono n="file-text" /> {j.doc.numero}.pdf</div>}</div>
      ) : (
        <div className={cn('rounded-lg p-4', canal === 'whatsapp' ? 'bg-chat-whatsapp dark:bg-chat-whatsapp-oscuro' : 'bg-muted')}><div className={cn('relative max-w-11/12 max-sm:max-w-full rounded-lg px-3 pt-2 pb-5 text-sm leading-snug wrap-anywhere whitespace-pre-line shadow-xs', canal === 'whatsapp' ? 'ml-auto rounded-br-xs bg-burbuja-whatsapp text-burbuja-texto dark:bg-burbuja-whatsapp-oscuro dark:text-burbuja-texto-oscuro' : 'rounded-bl-xs bg-card text-foreground')}>
          {canal === 'whatsapp' ? m.whatsapp.split(/(\*[^*]+\*)/g).map((t, i) => (/^\*[^*]+\*$/.test(t) ? <b key={i}>{t.slice(1, -1)}</b> : t)) : m.sms}
          <small className="absolute right-2 bottom-1 text-xs text-burbuja-hora">{hora}{canal === 'whatsapp' ? ' ✓✓' : ''}</small></div></div>
      )}
    </section>
  );
}
