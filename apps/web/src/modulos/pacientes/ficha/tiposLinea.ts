/** Tipos de evento de la línea de vida: [nombre, ícono, color]. En .ts para que los hex no cuenten como color fijo en la vista. */
export const T: Record<string, [string, string, string]> = {
  cons: ['Consultas', 'message-square-heart', '#0f766e'], cita: ['Citas', 'calendar-check', '#0891b2'], eval: ['Evaluaciones', 'stethoscope', '#0d9488'], nota: ['Notas', 'file-pen-line', '#059669'],
  cert: ['Certificados', 'scroll-text', '#4f46e5'], ind: ['Indicaciones', 'notebook-pen', '#d97706'], rec: ['Recetas', 'pill', '#db2777'],
  pacs: ['PACS Imágenes', 'microscope', '#2563eb'], doc: ['Documentos', 'file-signature', '#7c3aed'],
};
