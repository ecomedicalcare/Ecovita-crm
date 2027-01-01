import type { PestanaPapelera } from '@ecovita/shared';

/** Ícono de cada pestaña (boceto aprobado por Carlos, 1-ene-2027). */
export const ICONO_PESTANA: Record<PestanaPapelera, string> = {
  agenda: 'calendar-days', pacs: 'scan-line', evaluacion: 'clipboard-check', consultorio: 'stethoscope', historia: 'heart-pulse',
  documentos: 'pill', medico_legales: 'scale', empresas: 'building-2', certificados: 'award', pacientes: 'users',
  notas: 'notebook-pen', items: 'package', inventario: 'warehouse', seguros: 'shield-plus', usuarios: 'user-cog', contactos: 'contact',
};
