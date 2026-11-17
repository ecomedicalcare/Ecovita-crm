import type { DatosClinica } from '@ecovita/shared';
import { logoO, MARCA } from '../marca';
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
  const caja = propio ? { width: c.logoSidebarAncho, height: c.logoSidebarAlto } : { width: 124, height: 34 };
  const cajaCol = propio ? { width: c.logoColapsadoAncho, height: c.logoColapsadoAlto } : { width: 36, height: 36 };
  return (
    <>
      <div className={`crm-sidebar-header eco-marca${propio ? '' : ' eco-marca--ecognia'}`}>
        <span className="crm-logo-box crm-logo-box--expanded" style={caja}>
          <img src={logoO(c.logoSidebar, MARCA.logoSinPunto)} alt={propio ? c.nombreCom : MARCA.nombre} className="crm-sidebar-logo crm-sidebar-logo--light" />
          <img src={logoO(c.logoSidebarBlanco, MARCA.logoBlancoSinPunto)} alt={propio ? c.nombreCom : MARCA.nombre} className="crm-sidebar-logo crm-sidebar-logo--dark" />
          {!propio && <PuntoLuz abierto={abierto} />}
        </span>
        <div className="crm-sidebar-brand" title={c.nombreCom}>
          <span className="crm-brand-avatar" aria-hidden="true">
            <span className="crm-brand-avatar-letter">{inicial}</span>
          </span>
          <div className="crm-sidebar-brand-text">
            <p className="crm-sidebar-empresa-nombre">{c.nombreCom}</p>
            {c.rnc !== '' && <p className="crm-sidebar-empresa-rnc">RNC {c.rnc}</p>}
          </div>
        </div>
      </div>
      <div className="crm-sidebar-collapsed">
        <span className="crm-logo-box crm-logo-box--collapsed" style={cajaCol}>
          <img src={logoO(c.logoColapsado, MARCA.letra)} alt={propio ? c.nombreCom : MARCA.nombre} className="crm-sidebar-logo crm-sidebar-logo--light" />
          <img src={logoO(c.logoColapsadoBlanco, MARCA.letraOscuro)} alt={propio ? c.nombreCom : MARCA.nombre} className="crm-sidebar-logo crm-sidebar-logo--dark" />
        </span>
      </div>
    </>
  );
}
