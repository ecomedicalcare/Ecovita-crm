/**
 * Marca del marco (logo-1, Carlos 12-dic-2026): el CRM se ve siempre con la marca Ecognia. El logo de la clínica solo
 * sale en sus documentos (recetas, facturas, reserva, correos), no en el menú ni en el acceso
 * (docs/propuesta-logo-clinica.md). Las claves `marca_*` dejan de leerse; logo-4 las borra.
 */
export interface MarcaPropia {
  logo: string;
  logoBlanco: string;
  icono: string;
  iconoBlanco: string;
}

/** Nada que olvidar: se conserva porque Configuraciones lo llama al guardar. */
export const olvidarCache = () => {};

/** Siempre vacío = la web muestra la marca Ecognia. */
export async function marcaPropia(): Promise<MarcaPropia | null> {
  return null;
}
