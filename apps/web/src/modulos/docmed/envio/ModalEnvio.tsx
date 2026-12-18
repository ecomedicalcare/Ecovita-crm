import { useEffect, useState } from 'react';
import type { CanalEnvio, DatosEnvio, PdfDoc, RespEnvio } from '@ecovita/shared';
import { Alternar, Boton, Icono, Modal, confirmar, toast } from '@/kit';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';
import { abrirTicket } from '../pdf/recibo';
import { CANAL, hace } from './util';
import './envio.css';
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
        html: `<div class="dm-env-rx"><p>Por <b>${CANAL[canal].txt}</b> a <b>${esc(destino)}</b>.</p>${d.meds.length ? `<ul>${d.meds.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>` : ''}${d.controlado ? '<p class="dm-env-bloq">⚠ Contiene medicamentos controlados.</p>' : ''}</div>` });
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
      {!j || !d || !p ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div> : (
        <div className="dm-env">
          <div className="dm-env-doc" style={{ ['--k' as string]: d.color }}><span className="dm-env-doc__sym">{d.simbolo}</span>
            <div><b>{d.titulo}</b><small><code>{d.numero}</code> · {p.nombre}</small></div>
            {d.receta && <span className="dm-env-tag"><Icono n="pill" /> Receta{d.controlado ? ' · controlado' : ''}</span>}</div>
          {p.menor && p.tutor && <p className="dm-env-tutor"><Icono n="shield-check" /> Menor de edad: se usa el teléfono de su tutor, <b>{p.tutor.nombre}</b>{p.tutor.parentesco ? ` (${p.tutor.parentesco.toLowerCase()})` : ''}.</p>}
          {bloq && <p className="dm-env-bloq"><Icono n="ban" /> {bloq}</p>}
          {canales.length ? <>
            <Alternar etiqueta="Canal" valor={canal} onCambiar={(v) => setCanal(v as CanalEnvio)} opciones={canales.map((k) => ({ valor: k, etiqueta: CANAL[k].txt, icono: CANAL[k].ico }))} />
            <Panel j={j} canal={canal} valor={dest[canal]} onValor={(v) => setDest((x) => ({ ...x, [canal]: v }))} />
          </> : <p className="dm-env-nota is-warn"><Icono n="triangle-alert" /> Todos los canales están apagados en Configuraciones › Indicación médica.</p>}
          <div className="dm-env-links">
            <button type="button" onClick={() => void copiar()}><Icono n="copy" /> Copiar enlace</button>
            <a href={j.validar} target="_blank" rel="noopener noreferrer"><Icono n="shield-check" /> Verificación (QR)</a>
            <button type="button" onClick={() => void abrirTicket('indicacion', d.id)}><Icono n="qr-code" /> Ticket de acceso</button>
          </div>
          {j.historial.length > 0 && <details className="dm-env-hist"><summary><Icono n="history" /> Envíos anteriores ({j.historial.length})</summary>
            <ul>{j.historial.map((h, i) => <li key={i} className={h.estado === 'ok' ? '' : 'is-err'}><Icono n={CANAL[h.canal]?.ico ?? 'send'} /> <b>{h.destino}</b>
              <small>{hace(h.creado_en)}{h.por ? ` · ${h.por}` : ''}{h.estado === 'ok' ? '' : ` · ${h.detalle ?? 'error'}`}</small></li>)}</ul></details>}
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
    <section className="dm-env-pane" style={{ ['--c' as string]: C.col }}>
      <label className="dm-env-dest"><Icono n={C.ico} /><input className="ck-input" type={canal === 'email' ? 'email' : 'tel'} value={valor} onChange={(e) => onValor(e.target.value)}
        placeholder={canal === 'email' ? 'correo@ejemplo.com' : '809-000-0000'} autoComplete="off" aria-label={canal === 'email' ? 'Correo del paciente' : 'Teléfono del paciente'} /></label>
      <p className={`dm-env-nota${listo ? '' : ' is-warn'}`}><Icono n={listo ? 'info' : 'triangle-alert'} /> {nota}</p>
      {canal === 'email' ? (
        <div className="dm-env-mail"><div className="dm-env-mail__as"><small>Asunto</small><b>{m.asunto}</b></div>
          <div className="dm-env-mail__body" style={{ ['--k' as string]: j.doc.color }}>{m.email}</div>
          {j.pdf_adjunto && <div className="dm-env-mail__adj"><Icono n="file-text" /> {j.doc.numero}.pdf</div>}</div>
      ) : (
        <div className={`dm-env-chat is-${canal}`}><div className="dm-env-bub">
          {canal === 'whatsapp' ? m.whatsapp.split(/(\*[^*]+\*)/g).map((t, i) => (/^\*[^*]+\*$/.test(t) ? <b key={i}>{t.slice(1, -1)}</b> : t)) : m.sms}
          <small>{hora}{canal === 'whatsapp' ? ' ✓✓' : ''}</small></div></div>
      )}
    </section>
  );
}
