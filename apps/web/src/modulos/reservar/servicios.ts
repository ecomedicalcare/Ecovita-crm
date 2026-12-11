import type { ServicioWeb } from '@ecovita/shared';

/** res-2: buscar y agrupar los servicios del paso 1 (puro, sin React: se prueba aparte). */
export interface GrupoServicios { titulo: string; icono: string; servicios: ServicioWeb[]; destacados?: boolean }

/** Minúsculas y sin tildes, para que «sonografia» encuentre «Sonografía». */
export const normalizar = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

const ICONOS: [RegExp, string][] = [
  [/doppler|vascular|cardio|corazon|eco ?card/, 'heart-pulse'],
  [/sono|ultra|eco/, 'scan-line'],
  [/rayos|radiogra|hueso|densito/, 'bone'],
  [/laborator|analisis|sangre|prueba/, 'flask-conical'],
  [/certific|carta|informe|document/, 'file-text'],
  [/vacuna|inyecc/, 'syringe'],
  [/obstet|embaraz|prenatal|pediatr/, 'baby'],
];
/** Ícono según el nombre del grupo (o del servicio); si no se reconoce, el de consulta. */
export const iconoServicio = (t: string) => ICONOS.find(([r]) => r.test(normalizar(t)))?.[1] ?? 'stethoscope';

/**
 * Sin búsqueda: «Más pedidos» (los destacados) arriba y luego un grupo por categoría, cada servicio una sola vez.
 * Con búsqueda: los que coinciden por nombre, grupo o preparación, en sus grupos.
 */
export function agruparServicios(lista: readonly ServicioWeb[], q: string): GrupoServicios[] {
  const b = normalizar(q);
  const cumple = (s: ServicioWeb) => !b || normalizar(`${s.nombre} ${s.categoria} ${s.preparacion}`).includes(b);
  const grupos: GrupoServicios[] = [];
  const destacados = b ? [] : lista.filter((s) => s.destacado);
  if (destacados.length) grupos.push({ titulo: 'Más pedidos', icono: 'sparkles', servicios: destacados, destacados: true });
  const porCat = new Map<string, ServicioWeb[]>();
  for (const s of lista) {
    if (!cumple(s) || (!b && s.destacado)) continue;
    const c = s.categoria.trim() || 'Otros servicios';
    porCat.set(c, [...(porCat.get(c) ?? []), s]);
  }
  for (const [titulo, servicios] of [...porCat].sort(([a], [z]) => a.localeCompare(z, 'es')))
    grupos.push({ titulo, icono: iconoServicio(titulo), servicios });
  return grupos;
}
