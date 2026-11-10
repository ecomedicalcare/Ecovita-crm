import { useAuth } from '@/auth/AuthContext';
import { urlCrm } from '@/lib/crm';
import { useAviso } from './piezas';
import { TarjetaAcceso } from './TarjetaAcceso';

/**
 * PROVISIONAL hasta la ronda login-2: recuperar / cambiar contraseña y confirmar el correo todavía se hacen en el CRM
 * actual (misma base de datos y mismas cuentas). Esta tarjeta lo explica y abre la página del CRM.
 */
interface Props {
  titulo: string;
  icono: string;
  texto: string;
  paginaCrm: string;
  boton: string;
  /** Con sesión iniciada (paso obligatorio): en vez de «Volver al inicio de sesión», cerrar sesión. */
  conSesion?: boolean;
}

export function PaginaEnCrm({ titulo, icono, texto, paginaCrm, boton, conSesion }: Props) {
  const { aviso } = useAviso();
  const { salir } = useAuth();
  const consulta = typeof location !== 'undefined' ? location.search : '';
  return (
    <TarjetaAcceso titulo={titulo} icono={icono} sub={texto} aviso={aviso} volver={!conSesion}>
      <div style={{ display: 'grid', gap: 12 }}>
        <a className="au-btn" href={`${urlCrm(paginaCrm) ?? '#'}${consulta}`}>
          <span className="au-btn__txt">{boton}</span>
          <span className="au-btn__beat" aria-hidden="true" />
        </a>
        {conSesion && (
          <button type="button" className="au-plain-btn" onClick={() => void salir()}>
            Cerrar sesión
          </button>
        )}
      </div>
    </TarjetaAcceso>
  );
}
