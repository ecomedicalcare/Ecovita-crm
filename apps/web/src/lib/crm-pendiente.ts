/**
 * des-2 · Las únicas PÁGINAS del CRM viejo que Ecognia todavía abre, porque aún no tienen su versión aquí. Ninguna
 * imagen ni archivo sale ya del CRM (eso es lib/archivos.ts). Cada una se quita en su ronda y des-4 exige que este
 * archivo desaparezca (docs/modulos/desvincular.md §4):
 *   · papelera.php         → plan-papelera.md (pap-2)
 *   · medicos.php (firma)  → des-3 (subir foto, firma y sello en Ecognia)
 *   · configuracion?tab=…  → las secciones de Configuraciones en espera (Inteligencia, API e Integraciones…)
 *   · módulos sin migrar   → PaginaPendiente (Eco y lo que falte)
 */
const CRM = ((import.meta.env.VITE_CRM_PUBLICO_URL as string | undefined) || 'https://ecomedicc.do').replace(/\/$/, '');

export function paginaCrmPendiente(ruta: string | null | undefined): string | null {
  if (!ruta) return null;
  if (!/^[\w\-./]+(\.php)?(\?[\w=&%.\-]*)?$/.test(ruta) || /^(uploads|images)\//i.test(ruta)) return null; // solo páginas, nunca archivos
  return `${CRM}/${ruta.replace(/^\/+/, '')}`;
}
