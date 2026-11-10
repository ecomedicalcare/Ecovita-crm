import { useState, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { IconoLucide } from '@/kit';
import { urlCrm } from '@/lib/crm';
import { etiquetaRol } from '../catalogo';

/**
 * Mini-perfil del pie del menú (sidebar.php): foto (si no carga, las iniciales), nombre, rol «· En línea», y los
 * accesos al Centro de ayuda y a cerrar sesión.
 */
/** Iniciales como $iniciales de sidebar.php: primera letra de las dos primeras palabras (con tildes bien), o «U». */
const inicialesDe = (nombre: string) =>
  nombre.trim().split(/\s+/).slice(0, 2).map((p) => Array.from(p)[0] ?? '').join('').toUpperCase() || 'U';

interface Props {
  nombre: string;
  rol: string;
  foto: string;
  salir: () => void;
}

export function MiniPerfil({ nombre, rol, foto, salir }: Props) {
  const [fotoRota, setFotoRota] = useState(false);
  const conFoto = !!foto && !fotoRota;
  const etiqueta = etiquetaRol(rol);
  const alSalir = (e: MouseEvent) => {
    e.preventDefault();
    salir();
  };
  return (
    <div className="crm-user-footer" title={`${nombre} — ${etiqueta}`}>
      <Link className="crm-user-footer__main" to="/perfil" aria-label="Mi perfil" data-tour="menu.perfil">
        <span className={`crm-avatar${conFoto ? ' has-photo' : ''}`}>
          {conFoto && <img src={urlCrm(foto) ?? undefined} alt="" onError={() => setFotoRota(true)} />}
          <span className="crm-avatar__ini">{inicialesDe(nombre)}</span>
        </span>
        <span className="crm-user-info">
          <span className="crm-user-name">{nombre}</span>
          <span className="crm-user-role">
            {etiqueta} <span className="crm-user-estado">· En línea</span>
          </span>
        </span>
      </Link>
      <Link to="/ayuda" className="crm-user-logout crm-user-help" title="Centro de ayuda" aria-label="Centro de ayuda" data-tour="menu.ayuda">
        <IconoLucide n="life-buoy" />
      </Link>
      <a href="/login" data-no-progreso className="crm-user-logout" title="Cerrar sesión" aria-label="Cerrar sesión" onClick={alSalir}>
        <IconoLucide n="log-out" />
      </a>
    </div>
  );
}
