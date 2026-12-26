import { NOMBRE_PUBLICO, type ClaveRecorrido, type ParaRecorrido, type PersonaRecorridos, type RecorridoDePersona } from '@ecovita/shared';
import { recorridoDe } from '@/marco/eco/recorridos';

export const tituloDe = (k: ClaveRecorrido) => recorridoDe(k)?.titulo ?? k;
export const paraQuien = (l: readonly ParaRecorrido[] | undefined) => (!l?.length ? 'Nadie' : l.includes('todos') ? 'Todos' : l.map((p) => (p === 'todos' ? 'Todos' : NOMBRE_PUBLICO[p])).join(', '));
export const rolDe = (p: Pick<PersonaRecorridos, 'publico'>) => (p.publico ? NOMBRE_PUBLICO[p.publico] : 'General');
export const cuando = (f: string | null) => (f ? new Date(f.replace(' ', 'T')).toLocaleDateString('es-DO', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Nunca');
export const ESTADO: Record<RecorridoDePersona['estado'], [string, 'ok' | 'aviso' | 'neutro']> = { terminado: ['Terminado', 'ok'], a_medias: ['A medias', 'aviso'], sin_ver: ['Sin ver', 'neutro'] };
export const llano = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
