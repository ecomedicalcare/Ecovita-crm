import type { ParametrosNomina } from '@ecovita/shared';
import { api } from '@/lib/api';

const B = '/api/nomina/';
export const CLAVE_PARAMETROS = `${B}parametros`;
export const parametros = () => api<ParametrosNomina>(CLAVE_PARAMETROS);
