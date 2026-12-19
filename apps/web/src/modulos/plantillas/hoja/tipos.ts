import type { PermisoPedido, PiezaSistema, PlantillaDoc } from '@ecovita/shared';
import { PIEZAS_RECETA, disenoReceta } from '../../docmed/diseno/base';
import { PIEZAS_EVAL, PIEZAS_PACS, disenoEval, disenoPacs } from '../../evaluaciones/pdf/diseno';

/**
 * doc-3 y doc-4a: los documentos con diseño de hoja. Recetas y órdenes (uno común para los cuatro tipos), el informe de
 * PACS y la evaluación médica; cada uno con el permiso de configurar su módulo, sus piezas y su diseño de siempre.
 */
export type TipoHoja = 'receta' | 'informe_pacs' | 'evaluacion';
export interface ConfigHoja {
  /** Corta: cabe en el selector del celular (Carlos: nada que ensanche la página). */ etiqueta: string; titulo: string; nombre: string; permisos: PermisoPedido[]; piezas: PiezaSistema[]; base: () => PlantillaDoc;
  /** Lo que dice el interruptor y los avisos. */ nuevos: string; papel: string; previa: string;
}
export const TIPOS_HOJA: Record<TipoHoja, ConfigHoja> = {
  receta: { etiqueta: 'Recetas', titulo: 'recetas, órdenes, referimientos e indicaciones', nombre: 'Recetas y órdenes',
    permisos: ['puede_configurar_sistema', 'puede_cfg_indicaciones'], piezas: PIEZAS_RECETA, base: disenoReceta,
    nuevos: 'las recetas y órdenes que se emitan desde ahora', papel: '', previa: 'Receta de ejemplo con paciente y números ficticios, y los datos reales del centro.' },
  informe_pacs: { etiqueta: 'PACS', titulo: 'informe de PACS', nombre: 'Informe de PACS', permisos: ['puede_cfg_pacs'], piezas: PIEZAS_PACS, base: disenoPacs,
    nuevos: 'los informes que se firmen desde ahora', papel: 'Papel: carta. El texto del informe se escribe en PACS.',
    previa: 'Informe de ejemplo con paciente y texto ficticios, y los datos reales del centro.' },
  evaluacion: { etiqueta: 'Evaluación', titulo: 'evaluación médica', nombre: 'Evaluación médica', permisos: ['puede_cfg_evaluaciones'], piezas: PIEZAS_EVAL, base: disenoEval,
    nuevos: 'las evaluaciones que se firmen desde ahora', papel: 'Papel: carta. Las secciones se llenan en Evaluaciones.',
    previa: 'Evaluación de ejemplo con paciente y valores ficticios, y los datos reales del centro.' },
};
export const ORDEN_HOJA: TipoHoja[] = ['receta', 'informe_pacs', 'evaluacion'];

/** Los documentos que puede diseñar quien entra (el permiso de configurar cada módulo). */
export const tiposHoja = (puede: (p: PermisoPedido) => boolean): TipoHoja[] => ORDEN_HOJA.filter((t) => TIPOS_HOJA[t].permisos.every((p) => puede(p)));
