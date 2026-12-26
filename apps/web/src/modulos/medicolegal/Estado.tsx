import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { REVOCADO, TONO } from './clases';

/** Pastilla del estado del documento (antes `.dlg-pill--*`): Insignia del kit; «Por firmar» voltea su reloj de arena. */
export function PildoraDl({ c, ico, t }: { c: keyof typeof TONO; ico: string; t: string }) {
  return (
    <Insignia tono={TONO[c]} color={c === 'rev' ? REVOCADO : undefined} icono={ico}
      className={cn(c === 'pend' && '[&>svg]:animable:animate-arena', c === 'rev' && 'text-revocado dark:text-revocado-oscuro')}>{t}</Insignia>
  );
}
