import type { EnVivo } from '@ecovita/shared';
import { api } from '@/lib/api';

/** Pantalla «En vivo» (av-2): lo de hoy, cada bloque con su permiso de aviso. */
export const CLAVE_EN_VIVO = '/api/avisos/en_vivo';
export const leerEnVivo = (signal?: AbortSignal) => api<EnVivo>(CLAVE_EN_VIVO, { signal });
