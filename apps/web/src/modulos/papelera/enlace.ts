import { pestanasVisiblesPapelera, type PestanaPapelera } from '@ecovita/shared';
import { useAuth } from '@/auth/AuthContext';
import type { ItemMenu } from '@/kit';

export const rutaPapelera = (pestana: PestanaPapelera) => `/papelera?tab=${pestana}`;

/**
 * «Ver la papelera» del «⋯» de cada módulo (pap-5, P4): lleva a su pestaña de la Papelera general. `false` para quien no la ve,
 * con el mismo permiso que la pestaña.
 */
export function usePapeleraDe(pestana: PestanaPapelera): ItemMenu {
  const { usuario } = useAuth();
  return pestanasVisiblesPapelera(usuario?.permisos ?? [], usuario?.rol).includes(pestana) && { ico: 'trash-2', txt: 'Ver la papelera', href: rutaPapelera(pestana) };
}
