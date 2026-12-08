import { confirmar, toast } from '@/kit';
import { enviar, pdfDatos, refrescar } from './api';
import { aBase64 } from '../docmed/pdf/bytes';
import { bytesCert, descargarCert, verCert } from './pdf/archivo';
import { urlValidarCert } from './pdf/hoja';
import { copiarTexto } from '@/lib/portapapeles';

/** Acciones de un certificado (certificados-funciones.js): anular, papelera, copiar enlace, correo, WhatsApp y lote. */
const err = (e: unknown) => toast('error', e instanceof Error ? e.message : 'No se pudo completar la acción.');
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export async function anularCert(id: number, numero: string) {
  const r = await confirmar({ icon: 'warning', title: '¿Anular certificado?', html: `<strong>${esc(numero)}</strong> quedará como anulado.<br><small style="color:#718096">Esta acción no se puede deshacer.</small>`,
    input: 'textarea', inputPlaceholder: 'Motivo de anulación (requerido)...', confirmButtonText: 'Anular', confirmButtonColor: '#dc2626',
    inputValidator: (m: string) => (m?.trim() ? null : 'El motivo es obligatorio') });
  if (!r.isConfirmed) return false;
  try { toast('ok', (await enviar('anular', { cert_id: id, motivo: r.value })).msg); return true; } catch (e) { err(e); return false; }
}

/** Uno o varios a la papelera (60 días para restaurar); con «Deshacer». `motivoObligatorio` = «Eliminar los de esta página…». */
export async function papeleraCert(ids: number[], numero = '', motivoObligatorio = false) {
  const varios = ids.length > 1;
  const r = await confirmar({ icon: 'warning', title: varios ? `¿Eliminar ${ids.length} certificado(s)?` : 'Mover a papelera',
    html: varios ? `Se moverán a la papelera <b>${ids.length}</b> certificado(s).<br><small style="color:#718096">Podrá restaurarlos durante 60 días.</small>`
      : `¿Eliminar el certificado <strong>${esc(numero)}</strong>?<br><small style="color:#718096">Podrá restaurarlo desde la papelera durante 60 días.</small>`,
    input: 'textarea', inputPlaceholder: motivoObligatorio ? 'Motivo de la eliminación (requerido)...' : 'Motivo de eliminación (opcional)...',
    confirmButtonText: 'Eliminar', confirmButtonColor: '#dc2626',
    inputValidator: (m: string) => (!motivoObligatorio || m?.trim() ? null : 'El motivo es obligatorio') });
  if (!r.isConfirmed) return false;
  try {
    const x = await enviar<{ msg: string; ids: number[] }>('papelera', { ids: ids.join(','), motivo: r.value ?? '' });
    toast('ok', x.msg, { accion: { txt: 'Deshacer', fn: () => void enviar('restaurar', { ids: x.ids }).then((y) => toast('ok', y.msg)).catch(err) } });
    return true;
  } catch (e) { err(e); return false; }
}

/** fin-13d (D6): «Emitir» un borrador: recibe número, código y QR, y pasa la barrera del cobro. */
export async function emitirCert(id: number) {
  const r = await confirmar({ icon: 'question', title: '¿Emitir el certificado?', html: 'Recibe su número y su código de verificación. Después solo se corrige con «Editar» o se anula.',
    confirmButtonText: 'Emitir' });
  if (!r.isConfirmed) return false;
  try { toast('ok', (await enviar('emitir', { cert_id: id })).msg); refrescar(); return true; } catch (e) { err(e); return false; }
}

export async function copiarEnlace(token: string) {
  try { await copiarTexto(urlValidarCert(token)); toast('ok', '¡Link copiado!'); } catch { toast('error', 'No se pudo copiar.'); }
}

/** Correo con el PDF adjunto (lo arma el navegador con el diseño del certificado). */
async function mandarCorreo(id: number, destino: string, lote = false) {
  const pdf = aBase64(await bytesCert([await pdfDatos(id)]));
  return enviar<{ msg: string }>('enviar', { cert_id: id, canal: 'correo', destino, pdf, lote });
}
export async function enviarCorreoCert(id: number, sugerido = '') {
  const r = await confirmar({ title: 'Enviar certificado por correo', input: 'email', inputValue: sugerido, inputPlaceholder: 'correo@ejemplo.com',
    confirmButtonText: 'Enviar', confirmButtonColor: '#0284c7', inputValidator: (c: string) => (c ? null : 'Escribe un correo válido') });
  if (!r.isConfirmed) return;
  toast('live', 'Enviando…', { ms: 2500 });
  try { toast('ok', (await mandarCorreo(id, String(r.value))).msg); } catch (e) { err(e); }
}
export async function enviarWhatsAppCert(id: number, sugerido = '') {
  const r = await confirmar({ title: 'Enviar certificado por WhatsApp', input: 'tel', inputValue: sugerido, inputPlaceholder: '+1 809 555 1234',
    confirmButtonText: 'Enviar', confirmButtonColor: '#25D366', inputValidator: (t: string) => (t ? null : 'Escribe un teléfono válido') });
  if (!r.isConfirmed) return;
  const w = window.open('', '_blank'); // se abre ya (si no hay API, ahí va wa.me)
  try {
    const x = await enviar<{ msg: string; abrir: string | null }>('enviar', { cert_id: id, canal: 'whatsapp', destino: String(r.value) });
    if (x.abrir && w) w.location.href = x.abrir; else w?.close();
    toast('ok', x.msg);
  } catch (e) { w?.close(); err(e); }
}

/** Reenvío en lote al dato registrado de cada paciente; los que no lo tienen se reportan aparte. */
export async function enviarLote(ids: number[], canal: 'correo' | 'whatsapp') {
  if (!ids.length) return toast('info', 'Selecciona al menos un certificado');
  const r = await confirmar({ icon: 'question', title: `¿Enviar ${ids.length} certificado(s) por ${canal === 'whatsapp' ? 'WhatsApp' : 'correo'}?`,
    html: `Se enviará al ${canal === 'whatsapp' ? 'teléfono' : 'correo'} ya registrado de cada paciente.`, confirmButtonText: 'Enviar', confirmButtonColor: '#0284c7' });
  if (!r.isConfirmed) return;
  toast('live', `Enviando ${Math.min(ids.length, 100)} certificado(s)…`, { ms: 3000 });
  let ok = 0, mal = 0, sin = 0;
  const fallos: string[] = [];
  for (const id of ids.slice(0, 100)) {
    try { if (canal === 'correo') await mandarCorreo(id, '', true); else await enviar('enviar', { cert_id: id, canal, lote: true }); ok++; }
    catch (e) { const m = (e as Error).message; if (/no tiene (correo|teléfono)/.test(m)) sin++; else { mal++; fallos.push(m); } if (/necesita la API/.test(m)) break; }
  }
  const msg = `${ok} enviado(s), ${mal} fallido(s), ${sin} sin ${canal === 'whatsapp' ? 'teléfono' : 'correo'}.`;
  await confirmar({ icon: mal ? 'warning' : 'success', title: 'Envío en lote completado', html: `${msg}${fallos[0] ? `<br><small>${esc(fallos[0])}</small>` : ''}`, showCancelButton: false, confirmButtonText: 'Aceptar' });
}

export { verCert, descargarCert };
