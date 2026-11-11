import { createContext, useContext } from 'react';

/** Ruta base de la API del perfil que se muestra: el propio (/api/perfil) o el de otra persona (/api/usuarios/:id). */
export const BasePerfil = createContext('/api/perfil');
export const useBasePerfil = () => useContext(BasePerfil);
