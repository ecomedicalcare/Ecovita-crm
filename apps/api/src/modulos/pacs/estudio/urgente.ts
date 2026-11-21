import { MODALIDAD_PACS, type ModalidadPacs } from '@ecovita/shared';
import { cfgTexto } from '../../acceso/config';
import { correo } from '../../agenda/avisos/canales';
import type { Peticion } from '../../acceso/registro';
import { log, type Quien } from '../comun';

/**
 * Aviso interno al crear un estudio URGENTE (pacsAlertarEstudioUrgente del CRM): correo al administrador
 * (smtp_admin_email). No bloquea: si el correo falla, el estudio ya quedó creado. Los datos van escapados.
 */
const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export async function avisarUrgente(q: Quien, p: Peticion, d: { id: number; numero: string; paciente: string; tipo: string; modalidad: ModalidadPacs }) {
  try {
    const para = (await cfgTexto('smtp_admin_email', '')).trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(para)) return;
    const mod = `${d.modalidad} · ${MODALIDAD_PACS[d.modalidad]?.l ?? ''}`;
    const html = `<p>Se solicitó un estudio <strong>urgente</strong> que necesita atención:</p>
      <p><strong>${esc(d.numero)}</strong> — ${esc(d.paciente)}<br>${esc(mod)} — ${esc(d.tipo)}</p><p>Revísalo en la lista de PACS de Ecognia.</p>`;
    const r = await correo(para, 'Administración', `Estudio urgente — ${d.numero}`, html, `Estudio urgente ${d.numero} — ${d.paciente}. ${mod} — ${d.tipo}.`);
    if (r.ok) await log(q, 'pacs_alerta_urgente', `Aviso de estudio urgente ${d.numero} enviado a ${para}`, p, d.id);
  } catch (e) { console.error('[pacs] aviso de urgente', (e as Error).message); }
}
