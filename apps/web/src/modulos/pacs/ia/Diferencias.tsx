import { diffTexto, textoPlanoIa } from '@ecovita/shared';
import { cn } from '@/lib/utils';

/**
 * ia-inf-2 · «Ver cambios»: lo escrito contra lo que propone la IA, palabra por palabra. Lo quitado va tachado en rojo y
 * lo agregado resaltado en verde; los campos de la hoja salen como «[campo]». Para quien no distingue colores, el
 * tachado y el subrayado también marcan la diferencia.
 */
export function Diferencias({ antes, despues, className }: { antes: string; despues: string; className?: string }) {
  const d = diffTexto(textoPlanoIa(antes), textoPlanoIa(despues));
  return (
    <p className={cn('m-0 text-sm leading-relaxed whitespace-pre-wrap break-words', className)}>
      {d.map((t, i) => t.t === '=' ? <span key={i}>{t.v}</span>
        : t.t === '-' ? <del key={i} className="rounded-sm bg-destructive/10 text-destructive-texto">{t.v}</del>
          : <ins key={i} className="rounded-sm bg-ok/10 text-ok-texto underline decoration-ok/45">{t.v}</ins>)}
    </p>
  );
}
