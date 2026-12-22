import type { Sesion } from './api';

/** map-2b · el servicio «Mapeo vascular» de miembros inferiores (precio ficticio): sin él no se puede agregar un mapeo. */
export async function asegurarItemMapeo(s: Sesion, region: 'mi' | 'cuello' | 'ms' | 'abdomen' = 'mi'): Promise<number> {
  const sufijo = String(Date.now()).slice(-6);
  const categoria = await s.enviar<{ id: number }>('items/guardar_categoria', { nombre: `Doppler ${sufijo}`, tipo_item: 'servicio' });
  const unidad = await s.enviar<{ id: number }>('items/guardar_unidad', { nombre: `Mapeo ${sufijo}`, abreviatura: 'map' });
  const item = await s.enviar<{ id: number }>('items/guardar', { nombre: `Mapeo vascular de ${{ mi: 'miembros inferiores', cuello: 'cuello', ms: 'miembros superiores', abdomen: 'abdomen' }[region]} ${sufijo}`, tipo_item: 'servicio',
    categoria_id: categoria.id, unidad_id: unidad.id, precio: 2500, requiere_cita: false, mapeo_region: region });
  return item.id;
}
