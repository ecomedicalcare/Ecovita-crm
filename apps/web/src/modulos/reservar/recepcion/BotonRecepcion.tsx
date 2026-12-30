import { t } from '../idioma';
import { Boton } from '@/kit';
import { cn } from '@/lib/utils';

/**
 * Abre la recepcionista en línea. UI-IA-003 (auditoría 29-dic-2026): botón flotante fijo abajo a la derecha, el mismo lugar
 * en todos los pasos y sin empujar la lista; en el celular va encima de la barra fija de la reserva.
 */
export function BotonRecepcion({ onClick, sobreBarra }: { onClick: () => void; /** Hay barra fija de la reserva abajo (celular). */ sobreBarra?: boolean }) {
  return (
    <Boton
      variante="soft"
      icono="headset"
      data-recepcion
      aria-label={t('¿Dudas? Pregunte a la recepcionista')}
      className={cn('fixed right-4 bottom-4 z-30 h-12 rounded-full border border-border bg-card px-4 shadow-lg', sobreBarra && 'max-lg:bottom-36')}
      onClick={onClick}
    >
      <span className="max-sm:hidden">{t('¿Dudas? Pregunte a la recepcionista')}</span>
      <span className="sm:hidden">{t('¿Dudas?')}</span>
    </Boton>
  );
}
