import type { ServicioWeb } from '@ecovita/shared';

/** res-2: buscar y agrupar los servicios del paso 1 (puro, sin React: se prueba aparte). */
export interface GrupoServicios {
  titulo: string;
  icono: string;
  servicios: ServicioWeb[];
  destacados?: boolean;
}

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
  if (destacados.length)
    grupos.push({ titulo: 'Más pedidos', icono: 'sparkles', servicios: destacados, destacados: true });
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

/** res-5 (Carlos, 14-dic-2026): una pestaña por categoría para no ver todo el catálogo en una sola hoja. */
export interface PestanaServicios {
  valor: string;
  etiqueta: string;
  icono: string;
  contador: number;
}

/** Valor de la pestaña «Más pedidos» (los destacados). */
export const MAS_PEDIDOS = 'mas';
const categoria = (s: ServicioWeb) => s.categoria.trim() || 'Otros servicios';

/** «Más pedidos» primero (si hay destacados) y luego cada categoría en orden alfabético, con cuántos servicios tiene. */
export function pestanasServicios(lista: readonly ServicioWeb[]): PestanaServicios[] {
  const n = new Map<string, number>();
  for (const s of lista) n.set(categoria(s), (n.get(categoria(s)) ?? 0) + 1);
  const dest = lista.filter((s) => s.destacado).length;
  return [
    ...(dest ? [{ valor: MAS_PEDIDOS, etiqueta: 'Más pedidos', icono: 'sparkles', contador: dest }] : []),
    ...[...n]
      .sort(([a], [z]) => a.localeCompare(z, 'es'))
      .map(([c, k]) => ({ valor: c, etiqueta: c, icono: iconoServicio(c), contador: k })),
  ];
}

/**
 * Lo que se ve debajo de las pestañas. Con búsqueda se busca en todo el catálogo (la pestaña no limita: el paciente no
 * sabe en qué categoría está su estudio). Sin búsqueda, solo los de la pestaña, cada uno con su ícono; un destacado
 * también aparece en su categoría.
 */
export function serviciosDePestana(lista: readonly ServicioWeb[], pestana: string, q: string): GrupoServicios[] {
  if (normalizar(q)) return agruparServicios(lista, q);
  if (pestana === MAS_PEDIDOS) {
    const d = lista.filter((s) => s.destacado);
    return d.length ? [{ titulo: 'Más pedidos', icono: 'sparkles', servicios: d, destacados: true }] : [];
  }
  const servicios = lista.filter((s) => categoria(s) === pestana);
  return servicios.length ? [{ titulo: pestana, icono: iconoServicio(pestana), servicios }] : [];
}
