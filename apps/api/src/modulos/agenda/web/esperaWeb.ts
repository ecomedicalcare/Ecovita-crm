import { sel, uno } from '@/lib/pg';
import { HttpError } from '@/lib/http';
import { registrarLog } from '../../perfil/registro';

/**
 * Lista de espera pública (tanda L de la auditoría de la Agenda, 29-dic-2026): desde /reservar, quien no encuentra un
 * horario deja su nombre y teléfono para que la clínica le avise si se libera uno. Cae en la «Lista de espera» de la Agenda
 * con la nota «Pidió desde la reserva en línea». El mismo teléfono no se repite mientras siga esperando.
 */
const t = (v: unknown, max: number) => [...String(v ?? '').trim()].slice(0, max).join('');

export async function esperaDesdeWeb(i: Record<string, unknown>, ip: string, ua: string, nota = 'Pidió desde la reserva en línea') {
  const nombre = t(i.nombre, 160), telefono = t(i.telefono, 30), digitos = telefono.replace(/\D/g, '');
  if (nombre.length < 3) throw new HttpError(422, 'Escriba su nombre.', 'validacion');
  if (digitos.length < 10) throw new HttpError(422, 'Escriba un teléfono de 10 dígitos.', 'validacion');
  const preferencia = ['manana', 'tarde'].includes(String(i.preferencia)) ? String(i.preferencia) : 'cualquiera';
  const item = Number(i.item) || 0;
  const it = item ? await uno<{ nombre: string }>('SELECT nombre FROM finanzas.items WHERE id = :id AND deleted_at IS NULL', { id: item }) : null;
  const ya = await sel<{ id: number }>(`SELECT id::int AS id FROM agenda.lista_espera WHERE deleted_at IS NULL AND estado IN ('esperando','contactado')
      AND right(regexp_replace(coalesce(telefono, ''), '\\D', '', 'g'), 10) = :d LIMIT 1`, { d: digitos.slice(-10) });
  if (ya.length) return { ok: true as const, msg: 'Ya estaba en la lista de espera. Le avisaremos si se libera un horario.' };
  const r = await uno<{ id: number }>(`INSERT INTO agenda.lista_espera (nombre, telefono, estudio, preferencia, notas, estado, creado_en)
      VALUES (:nombre, :telefono, :estudio, :preferencia, :nota, 'esperando', now()) RETURNING id::int AS id`,
    { nombre, telefono, estudio: it?.nombre ?? null, preferencia, nota });
  await registrarLog(0, 'lista_espera_web', 'agenda', `Lista de espera #${r!.id}: ${nota.toLowerCase()}`, { ip, ua }, { referencia: r!.id });
  return { ok: true as const, msg: 'Listo. Le avisaremos si se libera un horario.' };
}
