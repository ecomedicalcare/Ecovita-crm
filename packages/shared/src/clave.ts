/**
 * Frase larga (seg-claves-filtradas, N1-04): desde este largo no se piden mayúsculas, números ni símbolos, aunque
 * Configuración › Seguridad los exija. Lo usan la API al validar y el medidor de la web, para que digan lo mismo.
 */
export const LARGO_FRASE = 15;

/** Con pocas letras distintas («aaaaaaaaaaaaaaab») no cuenta como frase. */
export const esFraseLarga = (clave: string) => {
  const letras = [...clave];
  return letras.length >= LARGO_FRASE && new Set(letras).size >= 8;
};
