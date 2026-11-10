import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { PermisoPedido } from '@ecovita/shared';

/**
 * Registro central de módulos: de aquí salen las rutas (main.tsx) y el menú lateral (Layout.tsx).
 * Migrar un módulo = crear su carpeta en src/modulos/<modulo>/ y agregar UNA entrada aquí.
 * Los grupos y el orden siguen el menú del CRM PHP (includes/crm-shell.php).
 */
export type GrupoMenu = 'General' | 'Operaciones' | 'Módulos clínicos' | 'Finanzas' | 'Administración';

export interface Modulo {
  /** Clave igual a la del CRM PHP (MAPA-CRM.md), p. ej. 'pacientes'. */
  clave: string;
  ruta: string;
  etiqueta: string;
  grupo: GrupoMenu;
  permiso?: PermisoPedido;
  /** Solo para superadmin (herramientas internas como la muestra del kit). */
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
    etiqueta: 'Inicio',
    grupo: 'General',
    Pagina: cargar(() => import('./inicio/PaginaInicio'), 'PaginaInicio'),
  },
  {
    clave: 'pacientes',
    ruta: '/pacientes',
    etiqueta: 'Pacientes',
    grupo: 'Módulos clínicos',
    permiso: 'puede_ver_pacientes',
    Pagina: cargar(() => import('./pacientes/PaginaPacientes'), 'PaginaPacientes'),
  },
  {
    clave: 'kit',
    ruta: '/kit',
    etiqueta: 'Kit visual',
    grupo: 'Administración',
    soloSuperadmin: true,
    Pagina: cargar(() => import('./kit/PaginaKit'), 'PaginaKit'),
  },
];
