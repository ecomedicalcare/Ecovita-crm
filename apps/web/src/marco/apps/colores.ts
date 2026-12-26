/**
 * Clase del color de cada módulo (estilos/tokens-apps.css). Literales para que Tailwind las encuentre; un módulo sin
 * color propio toma el acento del usuario.
 */
const CLASES: Record<string, string> = {
  agenda: 'app-agenda',
  tareas: 'app-tareas',
  conversaciones: 'app-conversaciones',
  pacientes: 'app-pacientes',
  medicos: 'app-medicos',
  historia_clinica: 'app-historia-clinica',
  evaluacion_medica: 'app-evaluacion-medica',
  notas_evolucion: 'app-notas-evolucion',
  pacs: 'app-pacs',
  laboratorio: 'app-laboratorio',
  hospitalizacion: 'app-hospitalizacion',
  recetas: 'app-recetas',
  ordenes: 'app-ordenes',
  certificados: 'app-certificados',
  documentos_legales: 'app-documentos-legales',
  plantillas: 'app-plantillas',
  vademecum: 'app-vademecum',
  empresas: 'app-empresas',
  reporte_salud: 'app-reporte-salud',
  facturacion: 'app-facturacion',
  certificacion_ecf: 'app-certificacion-ecf',
  compras: 'app-compras',
  gasto_express: 'app-gasto-express',
  nomina: 'app-nomina',
  tesoreria: 'app-tesoreria',
  contabilidad: 'app-contabilidad',
  reportes: 'app-reportes',
  ars: 'app-ars',
  contactos: 'app-contactos',
  item: 'app-item',
  inventario: 'app-inventario',
  configuracion: 'app-configuracion',
  usuarios: 'app-usuarios',
  perfil: 'app-perfil',
  ayuda: 'app-ayuda',
  privacidad: 'app-privacidad',
};

export const claseApp = (clave: string): string => CLASES[clave] ?? (clave.startsWith('cfg_') ? 'app-configuracion' : '');
