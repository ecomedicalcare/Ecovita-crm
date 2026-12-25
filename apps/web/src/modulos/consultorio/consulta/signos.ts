import { CLAVES_SIGNOS, SIGNOS, type ClaveSigno } from '@ecovita/shared';
import { leerSignos, type FormConsulta } from '../../historia/consulta/estado';

/** Signos fuera de lo que acepta la base (una temperatura de 380): la API no los guarda, así que se marcan al escribirlos. */
export const signosMalos = (f: FormConsulta): ClaveSigno[] => {
  const s = leerSignos(f);
  return CLAVES_SIGNOS.filter((k) => { const v = s[k], [, , min, max] = SIGNOS[k]; return v != null && (v < min || v > max); });
};
export const limites = (k: ClaveSigno) => `Revisa: de ${SIGNOS[k][2]} a ${SIGNOS[k][3]} ${SIGNOS[k][1]}.`;
