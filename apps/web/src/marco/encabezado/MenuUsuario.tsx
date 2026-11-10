import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { Icono } from '@/kit';
import { urlCrm } from '@/lib/crm';
import { rutaDeClave } from '../catalogo';

/**
 * Menú de usuario del header (#userDropdown, toggleUserMenu): foto o iniciales, nombre, badge del rol
 * (obtenerBadgeRol) y el menú: Mi perfil, Configuración (puede_configurar_sistema), Mis actividades (puede_ver_logs),
 * Centro de ayuda y Cerrar sesión. Se cierra al tocar fuera o con Esc.
 */
const BADGES: Record<string, [string, string, string]> = {
  superadmin: ['badge-superadmin', 'Super Administrador', 'Super Admin'],
  admin: ['badge-admin', 'Administrador', 'Administrador'],
  editor: ['badge-editor', 'Personal', 'Personal'],
  visor: ['badge-visor', 'Solo lectura', 'Solo lectura'],
};
const ruta = rutaDeClave;
export const inicialesDe = (nombre: string) =>
  nombre.trim().split(/\s+/).slice(0, 2).map((p) => Array.from(p)[0] ?? '').join('').toUpperCase() || 'U';

interface Props {
  nombre: string;
  rol: string;
  foto: string;
  marca: string;
  configurar: boolean;
  verLogs: boolean;
  salir: () => void;
}

export function MenuUsuario({ nombre, rol, foto, marca, configurar, verLogs, salir }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [fotoRota, setFotoRota] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const [clase, titulo, texto] = BADGES[rol] ?? ['badge-default', '', 'Usuario'];

  useEffect(() => {
    const fuera = (e: MouseEvent) => caja.current && !caja.current.contains(e.target as Node) && setAbierto(false);
    const esc = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setAbierto(false);
    document.addEventListener('click', fuera);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('click', fuera);
      document.removeEventListener('keydown', esc);
    };
  }, []);

  const tecla = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setAbierto((a) => !a);
    }
  };
  const cerrar = () => setAbierto(false);
  const conFoto = !!foto && !fotoRota;

  return (
    <div className={`crm-user-dropdown${abierto ? ' open' : ''}`} id="userDropdown" ref={caja}>
      <div className="crm-user-button" onClick={() => setAbierto((a) => !a)} role="button" tabIndex={0} aria-haspopup="menu" aria-expanded={abierto} onKeyDown={tecla}>
        {conFoto && <img src={urlCrm(foto) ?? undefined} alt={nombre} className="crm-user-avatar" onError={() => setFotoRota(true)} />}
        <div className="crm-user-avatar-fallback" style={{ display: conFoto ? 'none' : 'flex' }}>
          {inicialesDe(nombre)}
        </div>
        <div className="crm-user-info">
          <div className="crm-user-name">{nombre}</div>
          <div className="crm-user-role">
            <span className={`badge ${clase}`} title={titulo || undefined}>
              {texto}
            </span>
          </div>
        </div>
        <svg className="crm-user-arrow" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M2 4l4 4 4-4" />
        </svg>
      </div>

      <div className="crm-user-menu" role="menu">
        <div className="crm-user-menu-head">
          <b>{nombre}</b>
          <small>{marca}</small>
        </div>
        <Link to="/perfil" className="crm-user-menu-item" role="menuitem" onClick={cerrar}>
          <span className="icon"><Icono n="user-round" /></span>
          <span>Mi perfil</span>
        </Link>
        {configurar && (
          <Link to={ruta('configuracion')} className="crm-user-menu-item" role="menuitem" onClick={cerrar}>
            <span className="icon"><Icono n="settings" /></span>
            <span>Configuración</span>
          </Link>
        )}
        {verLogs && (
          <Link to={ruta('ver_logs')} className="crm-user-menu-item" role="menuitem" onClick={cerrar}>
            <span className="icon"><Icono n="clipboard-list" /></span>
            <span>Mis actividades</span>
          </Link>
        )}
        <Link to="/ayuda" className="crm-user-menu-item" role="menuitem" onClick={cerrar}>
          <span className="icon"><Icono n="life-buoy" /></span>
          <span>Centro de ayuda</span>
        </Link>
        <div className="crm-user-menu-separator" />
        <a
          href="/login" data-no-progreso
          className="crm-user-menu-item crm-user-menu-logout"
          role="menuitem"
          onClick={(e) => {
            e.preventDefault();
            cerrar();
            salir();
          }}
        >
          <span className="icon"><Icono n="log-out" /></span>
          <span>Cerrar sesión</span>
        </a>
      </div>
    </div>
  );
}
