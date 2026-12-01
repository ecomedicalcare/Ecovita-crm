import type { DatosClinica } from '@ecovita/shared';
import { logoO, MARCA } from '../marca';
import { cn } from '@/lib/utils';
import { PuntoLuz } from './PuntoLuz';

/**
 * Marca del menú (sidebar.php): logo grande de la clínica con su versión blanca para el modo oscuro, fila
 * «inicial + nombre comercial + RNC» (Ronda 57c) y, con el menú colapsado, el logo colapsado. Los logos vienen de
 * Configuración › Logo y empresa (desde el CRM público mientras convivan); si la empresa no subió el suyo, se ve la
 * marca Ecognia (logo horizontal abierto, ícono con el menú colapsado).
 */
const POR_DEFECTO: DatosClinica = {
  nombreCom: 'ECOMEDICC', rnc: '', logoSidebar: '', logoSidebarBlanco: '',
  logoColapsado: '', logoColapsadoBlanco: '',
  logoSidebarAncho: 170, logoSidebarAlto: 64, logoColapsadoAncho: 54, logoColapsadoAlto: 54,
};

export function Marca({ clinica, abierto = true }: { clinica: DatosClinica | null; abierto?: boolean }) {
  const c = clinica ?? POR_DEFECTO;
  const inicial = c.nombreCom ? c.nombreCom.charAt(0).toUpperCase() : '';
  const propio = c.logoSidebar !== '';
  // La marca Ecognia es apaisada: cabe mejor más baja que el logo de una clínica
  const caja = propio ? { width: c.logoSidebarAncho, height: c.logoSidebarAlto } : { width: 132, height: 48 };
  const cajaCol = propio ? { width: c.logoColapsadoAncho, height: c.logoColapsadoAlto } : { width: 36, height: 36 };
  const claro = 'crm-sidebar-logo crm-sidebar-logo--light block size-full object-contain object-left dark:hidden in-data-[side=marino]:hidden';
  const oscuro = 'crm-sidebar-logo crm-sidebar-logo--dark hidden size-full object-contain object-left dark:block in-data-[side=marino]:block';
  return (
    <>
      <div className={cn('crm-sidebar-header eco-marca flex flex-col items-stretch gap-0 border-b-0 px-4 pt-3.5 md:in-[.collapsed]:hidden', !propio && 'eco-marca--ecognia')}>
        <span className={cn('crm-logo-box crm-logo-box--expanded relative flex max-w-full justify-start', propio ? 'mb-3 overflow-hidden' : 'mt-0.5 mb-2 overflow-visible')} style={caja}>
          <img src={logoO(c.logoSidebar, MARCA.logoSinPunto)} alt={propio ? c.nombreCom : MARCA.nombre} className={claro} />
          <img src={logoO(c.logoSidebarBlanco, MARCA.logoBlancoSinPunto)} alt={propio ? c.nombreCom : MARCA.nombre} className={oscuro} />
          {!propio && <PuntoLuz abierto={abierto} />}
        </span>
        <div className="crm-sidebar-brand group/emp flex w-full cursor-default items-center gap-2.5 rounded-xl border border-barra-vidrio-borde bg-linear-to-br from-barra-campo to-barra-hover px-2.5 py-2 shadow-xs transition duration-300 ease-suave hover:border-barra-activo-borde hover:shadow-md animable:hover:-translate-y-0.5" title={c.nombreCom}>
          <span
            className="crm-brand-avatar relative grid size-7.5 shrink-0 place-items-center rounded-lg bg-primary bg-degradado shadow-boton ring-1 ring-white/30 animable:transition-transform animable:duration-300 animable:ease-rebote animable:group-hover/emp:scale-106"
            aria-hidden="true"
          >
            <span className="crm-brand-avatar-letter text-xs font-extrabold text-primary-foreground animable:transition-transform animable:active:scale-118">{inicial}</span>
          </span>
          <div className="crm-sidebar-brand-text min-w-0 flex-1">
            <p className="crm-sidebar-empresa-nombre m-0 truncate text-xs leading-tight font-bold tracking-tight text-barra">{c.nombreCom}</p>
            {c.rnc !== '' && <p className="crm-sidebar-empresa-rnc m-0 mt-px text-2xs leading-normal font-bold tracking-wider text-barra-acento dark:text-primary-claro in-data-[side=marino]:text-primary-claro">RNC {c.rnc}</p>}
          </div>
        </div>
      </div>
      <div className="crm-sidebar-collapsed hidden border-b border-barra-linea px-1.5 py-4 text-center md:in-[.collapsed]:block">
        <span className="crm-logo-box crm-logo-box--collapsed mx-auto flex max-w-18 justify-center" style={cajaCol}>
          <img src={logoO(c.logoColapsado, MARCA.letra)} alt={propio ? c.nombreCom : MARCA.nombre} className={claro} />
          <img src={logoO(c.logoColapsadoBlanco, MARCA.letraOscuro)} alt={propio ? c.nombreCom : MARCA.nombre} className={oscuro} />
        </span>
      </div>
    </>
  );
}
