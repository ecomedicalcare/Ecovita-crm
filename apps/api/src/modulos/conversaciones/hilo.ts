import { HttpError } from '@/lib/http';

/** Lo que comparten la bandeja, la ficha, los avisos y unir hilos. */
export const NO_ESTA = () => new HttpError(404, 'Esa conversación ya no está. Las de más de 90 días se borran.', 'id');
/** Los 10 últimos números, para encontrar al paciente; vacío en Instagram, Messenger o si esconde su teléfono. */
export const diezDe = (canal: string, contacto: string) => { const d = canal === 'whatsapp' ? contacto.replace(/\D/g, '').slice(-10) : ''; return d.length === 10 ? d : ''; };
export const ES_SU_TELEFONO = (t: string, cols: readonly string[] = ['telefono', 'telefono2']) => `(${cols.map((c) => `right(regexp_replace(coalesce(${t}.${c}, ''), '\\D', '', 'g'), 10) = :d`).join(' OR ')})`;
/** La cita es del médico `:m` (SEG-AG-013): la suya o una donde hace algún estudio. */
export const CITA_SUYA = `(c.medico_id = :m OR EXISTS (SELECT 1 FROM agenda.cita_estudios z WHERE z.cita_id = c.id AND z.medico_id = :m AND z.deleted_at IS NULL))`;
