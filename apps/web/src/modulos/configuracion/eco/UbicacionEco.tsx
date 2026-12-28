import { EQUIPOS_ECO, type AjustesGlobo, type EquipoEco, type SitioEco } from '@ecovita/shared';
import { Seleccion } from '@/kit';
import { cn } from '@/lib/utils';
import { IconoEco } from '@/marco/eco/IconoEco';

const EQUIPOS: Record<EquipoEco, { nombre: string; caja: string }> = {
  computadora: { nombre: 'Computadora', caja: 'max-w-56 aspect-video' }, tablet: { nombre: 'Tablet', caja: 'max-w-44 aspect-4/3' }, celular: { nombre: 'Celular', caja: 'max-w-20 aspect-9/16' },
};
const SITIOS: { valor: SitioEco; etiqueta: string }[] = [{ valor: 'abajo', etiqueta: 'Abajo a la derecha' }, { valor: 'cabecera', etiqueta: 'En la cabecera' }, { valor: 'ambos', etiqueta: 'En los dos lados' }, { valor: 'oculto', etiqueta: 'Oculta' }];
const ESFERA = 'absolute size-4', NUBE = 'absolute h-3 w-12 rounded-sm bg-primary/35';

/** Una pantalla en chiquito: dónde queda la esfera y desde dónde sale el globito. */
function Mini({ e, sitio, globo }: { e: EquipoEco; sitio: SitioEco; globo: boolean }) {
  const abajo = sitio === 'abajo' || sitio === 'ambos', arriba = sitio === 'cabecera' || sitio === 'ambos', cel = e === 'celular';
  return (
    <div aria-hidden="true" className="grid place-items-center md:h-36">
      <div className={cn('relative w-full overflow-hidden rounded-lg border border-border bg-muted', EQUIPOS[e].caja)}>
        <span className="absolute inset-x-0 top-0 h-6 border-b border-border bg-card" />
        <span className={cn('absolute left-2 h-2 w-1/2 rounded-full bg-border', cel ? 'top-12' : 'top-8')} /><span className={cn('absolute left-2 h-2 w-1/3 rounded-full bg-border', cel ? 'top-16' : 'top-12')} />
        {cel && <span className="absolute inset-x-1 bottom-1 h-4 rounded-md bg-card" />}
        {arriba && <><IconoEco quieta className={cn(ESFERA, 'top-1 right-2')} />{globo && <span className={cn(NUBE, 'top-7 right-2')} />}</>}
        {abajo && <><IconoEco quieta className={cn(ESFERA, 'right-2', cel ? 'bottom-7' : 'bottom-2')} />{globo && <span className={cn(NUBE, 'right-2', cel ? 'bottom-12' : 'bottom-7')} />}</>}
      </div>
    </div>
  );
}

/** eco-10 · Dónde vive la esfera en cada equipo, con su vista previa. */
export function UbicacionEco({ a, onCambiar }: { a: AjustesGlobo; onCambiar: (s: AjustesGlobo['sitio']) => void }) {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
      {EQUIPOS_ECO.map((e) => (
        <div key={e} className="flex min-w-0 flex-col gap-4">
          <Mini e={e} sitio={a.sitio[e]} globo={a.modo !== 'apagado'} />
          <Seleccion etiqueta={EQUIPOS[e].nombre} valor={a.sitio[e]} opciones={SITIOS} onCambiar={(v) => onCambiar({ ...a.sitio, [e]: v as SitioEco })} />
        </div>
      ))}
    </div>
  );
}
