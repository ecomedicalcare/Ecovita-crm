import type { DatosClinica } from '@ecovita/shared';
import { urlCrm } from '@/lib/crm';

/**
 * Marca del menú (sidebar.php): logo grande de la clínica con su versión blanca para el modo oscuro, fila
 * «inicial + nombre comercial + RNC» (Ronda 57c) y, con el menú colapsado, el logo colapsado. Los logos vienen de
 * Configuraciones › Clínica y se muestran desde el CRM público mientras convivan (urlCrm).
 */
const POR_DEFECTO: DatosClinica = {
  nombreCom: 'ECOMEDICC', rnc: '', logoSidebar: 'images/logo.png', logoSidebarBlanco: 'images/logo.png',
  logoColapsado: 'images/logoadmin.png', logoColapsadoBlanco: 'images/logoadmin.png',
  logoSidebarAncho: 170, logoSidebarAlto: 64, logoColapsadoAncho: 54, logoColapsadoAlto: 54,
};

export function Marca({ clinica }: { clinica: DatosClinica | null }) {
  const c = clinica ?? POR_DEFECTO;
  const inicial = c.nombreCom ? c.nombreCom.charAt(0).toUpperCase() : '';
  return (
    <>
      <div className="crm-sidebar-header">
        <span className="crm-logo-box crm-logo-box--expanded" style={{ width: c.logoSidebarAncho, height: c.logoSidebarAlto }}>
          <img src={urlCrm(c.logoSidebar) ?? undefined} alt={c.nombreCom} className="crm-sidebar-logo crm-sidebar-logo--light" />
          <img src={urlCrm(c.logoSidebarBlanco) ?? undefined} alt={c.nombreCom} className="crm-sidebar-logo crm-sidebar-logo--dark" />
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
        <span className="crm-logo-box crm-logo-box--collapsed" style={{ width: c.logoColapsadoAncho, height: c.logoColapsadoAlto }}>
          <img src={urlCrm(c.logoColapsado) ?? undefined} alt={c.nombreCom} className="crm-sidebar-logo crm-sidebar-logo--light" />
          <img src={urlCrm(c.logoColapsadoBlanco) ?? undefined} alt={c.nombreCom} className="crm-sidebar-logo crm-sidebar-logo--dark" />
        </span>
      </div>
    </>
  );
}
