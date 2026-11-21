/** Piezas chicas del administrador de plantillas. */
export const sinTildes = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const textoPlano = (h: string) => h.replace(/<br\s*\/?>/gi, ' ').replace(/<\/(p|li|h\d|td)>/gi, ' ').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
export const vacio = (h: string) => textoPlano(h) === '' && !/<(table)/i.test(h);
export const corto = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);
/** Colores para categorías nuevas (semánticos del kit, legibles en claro y oscuro). */
export const COLORES = ['#0891b2', '#7c3aed', '#059669', '#d97706', '#db2777', '#2563eb', '#64748b', '#dc2626'];
