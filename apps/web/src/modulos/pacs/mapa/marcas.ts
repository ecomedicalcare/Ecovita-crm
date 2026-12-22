import { hallazgoRelevante, propuestaHallazgo, segmentoMapa, type HallazgoMapa } from '@ecovita/shared';

/**
 * map-2a/2b · qué marca lleva cada hallazgo en el dibujo (pantalla y hoja impresa) y su nombre en la leyenda. Cada tipo
 * tiene su trazo (guion y grosor), así el dibujo se lee también en blanco y negro.
 */
export type TipoMarca = 'reflujo' | 'trombosis' | 'estenosis' | 'oclusion' | 'placa' | 'perforante' | 'tratada' | 'flujo' | 'otro';
export type TipoTrazo = Exclude<TipoMarca, 'placa' | 'perforante'>;

export function tipoMarca(h: HallazgoMapa): TipoMarca | null {
  if (!hallazgoRelevante(h)) return null;
  const s = segmentoMapa(h.seg);
  if (s?.multiple) return propuestaHallazgo(h)?.grado === 'normal' && !h.grado ? null : 'perforante';
  switch (h.estado) {
    case 'reflujo': return 'reflujo';
    case 'trombosis_aguda': case 'trombosis_cronica': case 'recanalizada': return 'trombosis';
    case 'estenosis': case 'aneurisma': return 'estenosis';
    case 'oclusion': return 'oclusion';
    case 'placa': return 'placa';
    case 'tratada': case 'stent': case 'injerto': return 'tratada';
    case 'flujo_alterado': return 'flujo';
    default: return 'otro';
  }
}

/** Ancho y guion de cada trazo, en unidades del dibujo (el color lo pone cada medio). */
export const TRAZO: Record<TipoTrazo, { w: number; d?: string }> = {
  reflujo: { w: 5, d: '7 4' }, trombosis: { w: 7, d: '2 2' }, estenosis: { w: 5.5 }, oclusion: { w: 5 }, tratada: { w: 5, d: '1 4' }, flujo: { w: 5, d: '9 3 2 3' }, otro: { w: 4.5, d: '4 3' },
};

export const ETIQUETA_MARCA: Record<TipoMarca, string> = { reflujo: 'Reflujo', trombosis: 'Trombosis', estenosis: 'Estenosis', oclusion: 'Oclusión', placa: 'Placa',
  perforante: 'Perforante patológica', tratada: 'Tratada', flujo: 'Flujo alterado', otro: 'Otro hallazgo' };
