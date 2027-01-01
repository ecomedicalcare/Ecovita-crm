import { useConsulta } from '@/lib/consulta';
import { CLAVE_IDENTIDAD, pedirIdentidad } from '../identidad';
import { modoOido, type ModoOido } from './index';

/** ¿Con qué se le puede hablar aquí? `null`: la clínica lo apagó o este navegador no tiene con qué. Aparte de `identidad.ts` para no pesar al abrir Ecognia. */
export function useConOido(): ModoOido | null {
  const d = useConsulta(CLAVE_IDENTIDAD, pedirIdentidad, { frescoMs: 5 * 60_000 }).datos;
  return d?.oido ? modoOido(d.oido_nube) : null;
}
