import type { PermisoPedido, PiezaSistema, PlantillaDoc } from '@ecovita/shared';
import { PIEZAS_RECETA, disenoReceta } from '../../docmed/diseno/base';
import { PIEZAS_LEGAL, disenoLegal } from '../../medicolegal/pdf/diseno';
import { PIEZAS_EVAL, PIEZAS_IMAGENES, PIEZAS_PACS, disenoEval, disenoImagenes, disenoPacs } from '../../evaluaciones/pdf/diseno';

/**
 * doc-3, doc-4a y doc-4b: los documentos con diseño de hoja. Recetas y órdenes (uno común para los cuatro tipos), el
 * informe de PACS, la evaluación médica y los médico-legales; cada uno con el permiso de configurar su módulo, sus piezas y su diseño de siempre.
 */
export type TipoHoja = 'receta' | 'informe_pacs' | 'imagenes_pacs' | 'evaluacion' | 'medicolegal';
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
  imagenes_pacs: { etiqueta: 'Imágenes', titulo: 'hoja de imágenes de PACS', nombre: 'Hoja de imágenes', permisos: ['puede_cfg_pacs'], piezas: PIEZAS_IMAGENES, base: disenoImagenes,
    nuevos: 'las hojas de imágenes y los collages nuevos', papel: 'Papel: carta, horizontal o vertical según el collage. Los collages se arman en cada estudio.',
    previa: 'Hoja de ejemplo con un collage y un paciente ficticios, y los datos reales del centro.' },
  evaluacion: { etiqueta: 'Evaluación', titulo: 'evaluación médica', nombre: 'Evaluación médica', permisos: ['puede_cfg_evaluaciones'], piezas: PIEZAS_EVAL, base: disenoEval,
    nuevos: 'las evaluaciones que se firmen desde ahora', papel: 'Papel: carta. Las secciones se llenan en Evaluaciones.',
    previa: 'Evaluación de ejemplo con paciente y valores ficticios, y los datos reales del centro.' },
  medicolegal: { etiqueta: 'Legales', titulo: 'documentos médico-legales', nombre: 'Médico-legales', permisos: ['puede_gestionar_plantillas_doc', 'puede_ver_documentos_legales'],
    piezas: PIEZAS_LEGAL, base: disenoLegal, nuevos: 'los documentos médico-legales que se firmen desde ahora',
    papel: 'Papel: el de Configuraciones › Legales. El texto sale de cada plantilla médico-legal.',
    previa: 'Documento de ejemplo con paciente, texto y firmas ficticios, y los datos reales del centro.' },
};
export const ORDEN_HOJA: TipoHoja[] = ['receta', 'informe_pacs', 'imagenes_pacs', 'evaluacion', 'medicolegal'];

/** Los documentos que puede diseñar quien entra (el permiso de configurar cada módulo). */
export const tiposHoja = (puede: (p: PermisoPedido) => boolean): TipoHoja[] => ORDEN_HOJA.filter((t) => TIPOS_HOJA[t].permisos.every((p) => puede(p)));
