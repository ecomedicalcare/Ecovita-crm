import { Link } from 'react-router-dom';
import { PASOS_APPS, type RespuestaKpisApps } from '@ecovita/shared';
import { Icono } from '@/kit';
import { api } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';

/**
 * Primeros pasos de la empresa (map-2, plan-modo-aplicaciones.md §2; Carlos 30-dic-2026): Mi empresa, el primer paciente,
 * la primera factura e invitar al equipo. Salen solo mientras falten y solo a quien puede hacerlos (lo decide la API,
 * en la misma respuesta de las cifras); cuando están todos, la tarjeta desaparece. Cada fila abre donde se hace.
 */
const CLAVE = '/api/apps/kpis';
const pedir = () => api<RespuestaKpisApps>(CLAVE);
/** Fila de lista de /apps (Primeros pasos y Cuenta, HOM-7): 48 px, ícono de 20 px, separadas por una línea. */
export const FILA =
  'flex min-h-12 w-full cursor-pointer items-center gap-4 border-0 bg-transparent px-4 py-2 text-left text-sm font-medium text-foreground no-underline outline-none transition-colors dur-control hover:bg-muted focus-visible:bg-muted [&_svg]:size-5 [&_svg]:text-muted-foreground';

export function PrimerosPasos() {
  const { datos } = useConsulta(CLAVE, pedir, { frescoMs: 60_000 });
  const faltan = PASOS_APPS.filter((p) => datos?.pasos?.includes(p.clave));
  if (!faltan.length) return null;
  return (
    <section className="flex flex-col gap-2" aria-labelledby="apps-pasos">
      <h2 id="apps-pasos" className="m-0 text-sm font-semibold text-muted-foreground">
        Primeros pasos
      </h2>
      <ul className="ck-card m-0 flex list-none flex-col divide-y divide-border overflow-hidden p-0">
        {faltan.map((p) => (
          <li key={p.clave}>
            <Link to={p.ruta} className={FILA}>
              <Icono n={p.icono} />
              <span className="flex-1">{p.texto}</span>
              <Icono n="chevron-right" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
