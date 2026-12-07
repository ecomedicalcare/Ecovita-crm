import { ESTADOS_VISIBLES, type CitaAgenda, type EstadoVisible } from '@ecovita/shared';
import { vis } from './util';
import { cn } from '@/lib/utils';

/** Clases del pie (plan CSS propio, C-ag2): el color de cada estado llega en --c. */
const PIE = {
  raiz: 'ag-lg flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border px-3.5 py-2.5 text-xs',
  cuenta: 'inline-flex items-center gap-1.5 whitespace-nowrap text-muted-foreground [&_b]:font-extrabold [&_b]:text-foreground',
  vivo: (carga: boolean) =>
    cn('relative size-2 rounded-full after:absolute after:-inset-0.75 after:rounded-full after:border-2 animable:after:animate-onda', carga ? 'bg-aviso after:border-aviso' : 'bg-ok after:border-ok'),
  barra: 'flex h-1.75 min-w-24 flex-1 basis-32 gap-0.5 overflow-hidden rounded-full bg-foreground/7',
  tramo: 'min-w-0.75 flex-1 basis-0 cursor-pointer bg-c transition-all duration-300',
  grupo: 'inline-flex flex-wrap items-center gap-0.5',
  chip: (o: { cero?: boolean; apagado?: boolean; dia?: boolean }) =>
    cn(
      'inline-flex h-6.5 cursor-pointer items-center gap-1 rounded-full border border-transparent bg-transparent px-2 font-bold text-foreground transition duration-150 hover:border-c/55 hover:bg-c/11 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-95 aria-pressed:border-c/55 aria-pressed:bg-c/16 [&_b]:text-muted-foreground [&_b]:tabular-nums',
      o.cero && 'font-semibold text-muted-foreground [&_b]:font-semibold [&_b]:opacity-70',
      o.dia && 'font-semibold text-muted-foreground',
      o.apagado && 'opacity-60',
    ),
  punto: 'size-2 rounded-full bg-c',
  muestra: 'size-3.25 rounded-xs',
};

/**
 * Pie del calendario (#agLeyenda del CRM): «N citas en esta vista» con su punto en vivo, la barra proporcional por estado
 * y un chip por estado con su número. Al pasar el puntero (o enfocar) se resaltan en el calendario las citas de ese estado
 * y se apagan las demás; un clic lo deja fijo (otro clic lo suelta). Aparte, Festivo (cuántos hay en la vista) y No
 * laborable resaltan esos días.
 */
export type ClaveLg = EstadoVisible | 'festivo' | 'nolab';
interface Props { citas: CitaAgenda[]; festivos: number; foco: ClaveLg | null; fijo: ClaveLg | null; setFoco: (k: ClaveLg | null) => void; setFijo: (k: ClaveLg | null) => void; cargando?: boolean }

export function Pie({ citas, festivos, foco, fijo, setFoco, setFijo, cargando }: Props) {
  const n = new Map<EstadoVisible, number>();
  for (const c of citas) n.set(vis(c), (n.get(vis(c)) ?? 0) + 1);
  const tot = citas.length, activo = foco ?? fijo;
  const chip = (k: ClaveLg) => ({
    'aria-pressed': fijo === k, onMouseEnter: () => setFoco(k), onMouseLeave: () => setFoco(null), onFocus: () => setFoco(k), onBlur: () => setFoco(null),
    onClick: () => setFijo(fijo === k ? null : k),
  });
  return (
    <footer className={PIE.raiz} role="group" aria-label="Estados de las citas en esta vista">
      <span className={PIE.cuenta}><i className={PIE.vivo(!!cargando)} aria-hidden="true" /><b>{tot}</b> cita{tot === 1 ? '' : 's'} en esta vista</span>
      <span className={PIE.barra} aria-hidden="true">
        {(Object.keys(ESTADOS_VISIBLES) as EstadoVisible[]).filter((k) => n.get(k)).map((k) => (
          <i key={k} className={cn(PIE.tramo, activo && activo !== k && 'opacity-25')} style={{ flexGrow: n.get(k), ['--c' as string]: ESTADOS_VISIBLES[k][1] }} onClick={() => setFijo(fijo === k ? null : k)} />
        ))}
      </span>
      <span className={PIE.grupo}>
        {/* S7 (VIS-014): solo los estados que tienen citas en la vista (y el fijado, para poder soltarlo) */}
        {(Object.keys(ESTADOS_VISIBLES) as EstadoVisible[]).filter((k) => n.get(k) || fijo === k).map((k) => (
          <button key={k} type="button" className={PIE.chip({ cero: !n.get(k), apagado: !!fijo && fijo !== k })} style={{ ['--c' as string]: ESTADOS_VISIBLES[k][1] }} {...chip(k)}>
            <i className={PIE.punto} /><span className="max-md:hidden">{ESTADOS_VISIBLES[k][0]}</span><b>{n.get(k) ?? 0}</b>
          </button>
        ))}
      </span>
      <span className={cn(PIE.grupo, 'ml-auto max-md:ml-0')} aria-label="Días del calendario">
        <button type="button" className={PIE.chip({ dia: true, apagado: !!fijo && fijo !== 'festivo' })} style={{ ['--c' as string]: '#8b5cf6' }} {...chip('festivo')}><i className={cn(PIE.muestra, 'muestra-festivo')} /><span>Festivo</span><b>{festivos}</b></button>
        <button type="button" className={PIE.chip({ dia: true, apagado: !!fijo && fijo !== 'nolab' })} style={{ ['--c' as string]: '#94a3b8' }} {...chip('nolab')}><i className={cn(PIE.muestra, 'muestra-nolab')} /><span>No laborable</span></button>
      </span>
    </footer>
  );
}
