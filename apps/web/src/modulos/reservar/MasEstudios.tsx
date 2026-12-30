import type { ConfigReserva } from '@ecovita/shared';
import { Chip } from '@/components/ecognia/Chips';
import { Seleccion } from '@/components/ecognia/Campos';
import { moneyCorto } from '@/kit/formato';
import { t } from './idioma';
import type { Reserva } from './useReserva';

/** Hasta 2 estudios más (el servidor revisa el mismo tope). */
const TOPE = 2;

/**
 * Tanda L (29-dic-2026): «¿Otro estudio en la misma visita?». Se agregan hasta 2 estudios del catálogo a la misma cita;
 * la duración crece (el más largo más los minutos extra de cada otro) y las horas se vuelven a buscar con ella.
 */
export function MasEstudios({ cfg, r }: { cfg: ConfigReserva; r: Reserva }) {
  if (!r.servicio || cfg.servicios.length < 2) return null;
  const libres = cfg.servicios
    .filter((s) => s.id !== r.item && !r.extras.includes(s.id))
    .sort((a, b) => a.categoria.localeCompare(b.categoria, 'es'));
  return (
    <section className="grid min-w-0 gap-2" aria-label={t('Otro estudio en la misma visita')}>
      {r.mas.length > 0 && (
        <div className="flex min-w-0 flex-wrap gap-2">
          {r.mas.map((m) => (
            <Chip key={m.id} onQuitar={() => r.alternarExtra(m.id)} aria-label={t('Quitar {nombre}', { nombre: m.nombre })}>
              {m.nombre}
            </Chip>
          ))}
        </div>
      )}
      {r.extras.length < TOPE && libres.length > 0 && (
        <Seleccion
          etiqueta={t('¿Otro estudio en la misma visita?')}
          ayuda={t('Opcional. Se hace el mismo día, uno tras otro; las horas se ajustan a la duración total.')}
          valor=""
          placeholder={t('Agregar un estudio')}
          opciones={libres.map((s) => ({
            valor: String(s.id),
            etiqueta: [s.nombre, s.precio ? moneyCorto(s.precio) : ''].filter(Boolean).join(' · '),
            grupo: s.categoria.trim() || undefined,
          }))}
          onCambiar={(v) => Number(v) && r.alternarExtra(Number(v))}
        />
      )}
    </section>
  );
}
