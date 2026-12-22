import { textoDeCampo, type CampoPacs } from './campos.js';
import { resumenHoja } from './hoja.js';
import { SECCIONES_INFORME, type SeccionInforme, type TextosInforme } from './informe.js';

/**
 * inf-4 (plan-informe-pacs §A3 y E4, Carlos 21-dic-2026): lo que se avisa antes de firmar. Los campos vacíos (primero
 * los obligatorios) y los que se salen del rango. Se puede firmar igual tras confirmar: los vacíos salen como «___».
 */
export type MotivoAviso = 'obligatorio' | 'vacio' | 'rango';
export interface ItemAviso { seccion: SeccionInforme; titulo: string; nombre: string; motivo: MotivoAviso; valor?: string }

const nombre = (c: CampoPacs) => c.et?.trim() || 'Campo sin nombre';

export function avisoFirma(t: Partial<TextosInforme>): ItemAviso[] {
  const r = resumenHoja(t), items: ItemAviso[] = [];
  for (const s of SECCIONES_INFORME) {
    const x = r[s.k];
    x.pendientes.forEach((c) => items.push({ seccion: s.k, titulo: s.t, nombre: nombre(c), motivo: c.ob ? 'obligatorio' : 'vacio' }));
    x.fueraDeRango.forEach((c) => items.push({ seccion: s.k, titulo: s.t, nombre: nombre(c), motivo: 'rango', valor: textoDeCampo(c) }));
  }
  const peso: Record<MotivoAviso, number> = { obligatorio: 0, vacio: 1, rango: 2 };
  return items.sort((a, b) => peso[a.motivo] - peso[b.motivo]);
}
