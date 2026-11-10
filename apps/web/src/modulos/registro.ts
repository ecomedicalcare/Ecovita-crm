import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { PermisoPedido } from '@ecovita/shared';

/**
 * Registro de módulos MIGRADOS: de aquí salen las rutas (main.tsx). Migrar un módulo = crear su carpeta en
 * src/modulos/<modulo>/ y agregar UNA entrada aquí. El menú lateral NO se arma aquí: sale del catálogo del CRM
 * (includes/crm-shell.php → MODULOS_CRM / SECCIONES_MENU), con sus nombres, íconos, grupos y permisos; un módulo
 * registrado aquí deja de mostrar «todavía está en el CRM actual» y abre su pantalla.
 * Regla: `clave` = la clave del CRM y `ruta` = '/' + su slug del CRM (Dashboard = '/').
 */

export interface Modulo {
  /** Clave igual a la del CRM PHP (MAPA-CRM.md), p. ej. 'pacientes'. */
  clave: string;
  ruta: string;
  permiso?: PermisoPedido;
  /** Solo para superadmin (herramientas internas como la muestra del kit, que no está en el menú: se abre en /kit). */
  soloSuperadmin?: boolean;
  Pagina: LazyExoticComponent<ComponentType>;
}

// Cada pantalla se descarga solo cuando se abre (carga diferida): la web inicial sigue siendo liviana.
const cargar = <T extends Record<string, ComponentType>>(importar: () => Promise<T>, nombre: keyof T) =>
  lazy(() => importar().then((m) => ({ default: m[nombre] as ComponentType })));

export const MODULOS: Modulo[] = [
  {
    clave: 'dashboard',
    ruta: '/',
    Pagina: cargar(() => import('./inicio/PaginaInicio'), 'PaginaInicio'),
  },
  {
    clave: 'pacientes',
    ruta: '/pacientes',
    permiso: 'puede_ver_pacientes',
    Pagina: cargar(() => import('./pacientes/PaginaPacientes'), 'PaginaPacientes'),
  },
  {
    clave: 'kit',
    ruta: '/kit',
    soloSuperadmin: true,
    Pagina: cargar(() => import('./kit/PaginaKit'), 'PaginaKit'),
  },
];
