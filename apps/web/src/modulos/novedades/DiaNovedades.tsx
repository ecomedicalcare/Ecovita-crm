import { TIPOS_NOVEDAD, type ItemNovedad } from '@ecovita/shared';
import { Tarjeta } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';

/** Un grupo de novedades (un día publicado o «En camino»): título, insignia opcional y una fila por mejora. */
export function DiaNovedades({ titulo, items, nuevo, nivel = 2 }: { titulo: string; items: readonly ItemNovedad[]; nuevo?: boolean; nivel?: 2 | 3 }) {
  const H = nivel === 2 ? 'h2' : 'h3';
  return (
    <Tarjeta libre como="article" clase="grid gap-2 p-4">
      <H className="m-0 flex flex-wrap items-center gap-2 text-base font-semibold text-foreground">
        {titulo}
        {nuevo && <Insignia tono="info" punto>Nuevo para ti</Insignia>}
      </H>
      <ul className="m-0 grid list-none gap-2 p-0">
        {items.map((x) => (
          <li key={x.donde + x.texto} className="flex min-w-0 items-start gap-2 max-sm:flex-col max-sm:gap-1 border-t border-border pt-2 first:border-t-0 first:pt-0">
            <Insignia tono={TIPOS_NOVEDAD[x.tipo].tono} icono={TIPOS_NOVEDAD[x.tipo].icono} className="mt-0.5 flex-none">{TIPOS_NOVEDAD[x.tipo].etiqueta}</Insignia>
            <p className="m-0 min-w-0 leading-normal wrap-anywhere text-foreground">
              <b className="font-semibold">{x.donde}:</b> {x.texto}
            </p>
          </li>
        ))}
      </ul>
    </Tarjeta>
  );
}
