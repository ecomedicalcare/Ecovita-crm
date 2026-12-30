import { IDENTIDAD_DEF, type DatosClinica } from '@ecovita/shared';
import { MARCA } from '../marca';
import { PuntoLuz } from './PuntoLuz';

/**
 * Marca del menú: siempre la marca Ecognia (logo-1, Carlos 12-dic-2026: el logo de la clínica solo va en sus
 * documentos), con su versión blanca en el modo oscuro y la E sola con el menú colapsado. Debajo, la fila
 * «inicial + nombre comercial + RNC» (Ronda 57c) dice de qué clínica es la cuenta. La inicial va en un rectángulo con
 * borde del acento (Carlos, 6-dic-2026), no en el globito redondo con degradado.
 */
const POR_DEFECTO: DatosClinica = {
  nombreCom: 'Ecognia', rnc: '', logoSidebar: '', logoSidebarBlanco: '',
  logoColapsado: '', logoColapsadoBlanco: '',
  logoSidebarAncho: 170, logoSidebarAlto: 64, logoColapsadoAncho: 54, logoColapsadoAlto: 54, identidad: IDENTIDAD_DEF,
};

// RES-002 (30-dic-2026): con el celular de lado se oculta la fila de la clínica para que la lista del cajón tenga espacio
export function Marca({ clinica, abierto = true }: { clinica: DatosClinica | null; abierto?: boolean }) {
  const c = clinica ?? POR_DEFECTO;
  const inicial = c.nombreCom ? c.nombreCom.charAt(0).toUpperCase() : '';
  // Un 15 % más pequeña para ganar espacio (ui-6b, Carlos 12-dic-2026)
  const caja = { width: 112, height: 40 };
  const cajaCol = { width: 36, height: 36 };
  const claro = 'crm-sidebar-logo crm-sidebar-logo--light block size-full object-contain object-left dark:hidden in-data-[side=marino]:hidden';
  const oscuro = 'crm-sidebar-logo crm-sidebar-logo--dark hidden size-full object-contain object-left dark:block in-data-[side=marino]:block';
  return (
    <>
      <div className="crm-sidebar-header eco-marca eco-marca--ecognia flex flex-col items-stretch gap-0 border-b-0 px-4 pt-3.5 md:in-[.collapsed]:hidden">
        <span className="crm-logo-box crm-logo-box--expanded relative mt-0.5 mb-2 flex max-w-full justify-start overflow-visible" style={caja}>
          <img src={MARCA.logoSinPunto} alt={MARCA.nombre} className={claro} />
          <img src={MARCA.logoBlancoSinPunto} alt={MARCA.nombre} className={oscuro} />
          <PuntoLuz abierto={abierto} />
        </span>
        <div className="crm-sidebar-brand flex w-full apaisado:hidden items-center gap-2.25 border-y border-barra-linea pt-2.5 pb-3" title={c.nombreCom}>
          <span
            className="crm-brand-avatar group/av relative grid size-7 shrink-0 place-items-center rounded-sm border border-barra-acento/45 bg-barra-acento/10 in-data-[sb=paleta]:border-transparent in-data-[sb=paleta]:bg-grad-1 in-data-[sb=boton]:border-transparent in-data-[sb=boton]:bg-grad-1 in-data-[sb=boton]:bg-degradado"
            aria-hidden="true"
          >
            <span className="crm-brand-avatar-letter text-xs font-extrabold text-barra in-data-[sb=paleta]:text-primary-foreground in-data-[sb=boton]:text-primary-foreground">{inicial}</span>
          </span>
          <div className="crm-sidebar-brand-text min-w-0 flex-1">
            <p className="crm-sidebar-empresa-nombre m-0 truncate text-xs leading-tight font-bold tracking-tight text-barra">{c.nombreCom}</p>
            {c.rnc !== '' && <p className="crm-sidebar-empresa-rnc m-0 mt-px text-2xs leading-normal font-bold tracking-wider text-barra/60  ">RNC {c.rnc}</p>}
          </div>
        </div>
      </div>
      <div className="crm-sidebar-collapsed hidden border-b border-barra-linea px-1.5 py-4 text-center md:in-[.collapsed]:block">
        <span className="crm-logo-box crm-logo-box--collapsed mx-auto flex max-w-18 justify-center" style={cajaCol}>
          <img src={MARCA.letra} alt={MARCA.nombre} className={claro} />
          <img src={MARCA.letraOscuro} alt={MARCA.nombre} className={oscuro} />
        </span>
      </div>
    </>
  );
}
