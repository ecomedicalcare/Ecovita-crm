import { Link } from 'react-router-dom';
import { Icono, Tarjeta } from '@/kit';
import { MARCA } from '@/marco/marca';

/**
 * «Acerca de Ecognia» (Configuración) y «Soporte de Ecognia» (Ayuda › Contacto): la capa de la plataforma al lado de la
 * de la clínica (docs/marca-ecognia.md §2 y §11; Carlos, 1-ene-2027). El correo de soporte sale solo cuando MARCA.soporte
 * tiene una dirección.
 */
const ENLACE =
  'inline-flex min-h-11 items-center gap-2 py-1 font-semibold text-primary underline-offset-2 hover:underline dark:text-primary-claro [&_svg]:size-4';

export function AcercaEcognia({ soporte = false }: { soporte?: boolean }) {
  return (
    <Tarjeta clase="gap-4" aria-labelledby={soporte ? 'eco-soporte-t' : 'eco-acerca-t'}>
      <div className="flex items-center gap-3">
        <img src={MARCA.letra} alt="" className="size-10 flex-none object-contain dark:hidden" />
        <img src={MARCA.letraOscuro} alt="" className="hidden size-10 flex-none object-contain dark:block" />
        <span className="min-w-0">
          <h2 id={soporte ? 'eco-soporte-t' : 'eco-acerca-t'} className="m-0 text-base font-bold">
            {soporte ? 'Soporte de Ecognia' : 'Acerca de Ecognia'}
          </h2>
          <small className="block text-xs text-muted-foreground">{MARCA.descriptor}</small>
        </span>
      </div>
      <p className="m-0 text-sm leading-relaxed text-muted-foreground">
        {soporte
          ? 'Para fallas del sistema o ideas de mejora, usa «Reportar un problema». Para accesos y permisos, habla con el administrador de tu centro.'
          : MARCA.descripcion}
      </p>
      <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0">
        <li>
          <Link className={ENLACE} to="/novedades">
            <Icono n="sparkles" /> Novedades
          </Link>
        </li>
        <li>
          <Link className={ENLACE} to="/privacidad#terminos">
            <Icono n="file-text" /> Términos y privacidad
          </Link>
        </li>
        {MARCA.soporte && (
          <li>
            <a className={ENLACE} href={`mailto:${MARCA.soporte}`}>
              <Icono n="mail" /> {MARCA.soporte}
            </a>
          </li>
        )}
      </ul>
    </Tarjeta>
  );
}
