/**
 * Nombre corto de los módulos de nombre largo, para el encabezado del celular y la rejilla de Apps, donde el nombre
 * completo se cortaba («Ventas y facturación» → «Facturación», como en las maquetas que aprobó Carlos el 12-dic-2026).
 */
const CORTOS: Record<string, string> = {
  dashboard: 'Inicio',
  facturacion: 'Facturación',
  pacs: 'PACS',
  documentos_legales: 'Médico-legales',
  certificados: 'Certificados',
  ordenes: 'Órdenes',
  evaluacion_medica: 'Evaluación',
  notas_evolucion: 'Notas',
  certificacion_ecf: 'e-CF',
  configuracion: 'Configuración',
  reporte_salud: 'Reporte de salud',
  cfg_hub: 'Comunicaciones',
  cfg_servicios: 'Servicios',
  cfg_seguridad: 'Seguridad',
};

export const nombreCorto = (clave: string, largo: string) => CORTOS[clave] ?? largo;
