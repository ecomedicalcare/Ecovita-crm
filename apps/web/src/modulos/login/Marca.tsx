import type { EstadoHilo } from './piezas';
import { MARCA } from '@/marco/marca';
import { cn } from '@/lib/utils';
import { Icono } from '@/kit';
import { HiloPanel } from './HiloNeuronal';
import { RedMarca } from './RedMarca';

/**
 * Panel de marca del login: el login es de la plataforma, así que siempre lleva Ecognia (docs/marca-ecognia.md §2 y §7b):
 * la «E», el lema, la frase, las áreas del CRM, el hilo neuronal y las garantías, sobre la noche Ecognia. Arriba a la
 * derecha, la red neuronal de la imagen para compartir (RedMarca; Carlos, 1-ene-2027).
 * Fondo de la pantalla: la red neuronal Ecognia (useHojaAcceso), como en el resto del CRM.
 */
const MODULOS: [string, string][] = [
  ['calendar-days', 'Agenda y turnos'],
  ['clipboard-list', 'Historia clínica'],
  ['scan-line', 'PACS e imágenes'],
  ['file-text', 'Recetas y certificados'],
  ['wallet', 'Facturación electrónica'],
  ['package', 'Finanzas e inventario'],
];
const GARANTIAS: [string, string][] = [
  ['lock-keyhole', 'Conexión cifrada'],
  ['shield-check', 'Verificación en dos pasos'],
  ['scan-eye', 'Cada acceso queda registrado'],
];

export function PanelMarca({ hilo, className }: { hilo: EstadoHilo; className?: string }) {
  return (
    <section
      data-panel="marca"
      aria-label={MARCA.nombre}
      className={cn(
        'relative isolate flex flex-col gap-4 overflow-hidden rounded-3xl bg-linear-160 from-noche-1 to-noche-2 p-5 text-white lg:min-h-150 lg:gap-5 lg:px-8 lg:pt-8 lg:pb-6',
        className,
      )}
    >
      <RedMarca className="absolute top-0 right-0 -z-10 h-14 w-1/4 sm:h-32 sm:w-2/5 lg:h-52 lg:w-1/2" />
      <div className="flex items-center gap-3">
        {/* La «E» sola, sin contenedor (Carlos, 12-dic-2026), como en el menú lateral y el encabezado del celular */}
        <img data-logo-acceso src={MARCA.letraOscuro} alt="" className="size-11 shrink-0 object-contain lg:size-12" />
        <span>
          <b className="block text-lg font-bold tracking-wider">{MARCA.nombre}</b>
          <small className="mt-1 block text-xs font-bold tracking-widest text-menta-suave uppercase">Gestión médica integral</small>
        </span>
      </div>
      <div className="flex flex-col gap-3 lg:my-auto lg:gap-4">
        <h1 className="m-0 flex flex-col gap-1 text-2xl leading-tight font-bold tracking-tight lg:gap-2 lg:text-4xl">
          <span className="text-white">Tu clínica, conectada.</span>
          <span className="text-menta">Toda la gestión médica, en un solo sistema.</span>
        </h1>
        <ul className="m-0 hidden list-none grid-cols-2 gap-2 p-0 lg:grid">
          {MODULOS.map(([i, t]) => (
            <li
              key={t}
              className="flex items-center gap-2.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm font-semibold"
            >
              <Icono n={i} className="size-4 flex-none text-menta" />
              {t}
            </li>
          ))}
        </ul>
      </div>
      <HiloPanel hilo={hilo} />
      <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1.5 p-0 text-xs font-semibold text-white/80">
        {GARANTIAS.map(([i, t]) => (
          <li key={t} className="inline-flex items-center gap-1.5">
            <Icono n={i} className="size-4 text-menta" /> {t}
          </li>
        ))}
      </ul>
    </section>
  );
}
