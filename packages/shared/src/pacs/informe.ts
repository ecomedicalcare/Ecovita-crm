import type { EstadoInformePacs } from './tipos.js';

/** Informe médico de un estudio (pacs.php?modo=informe → /pacs/:id/informe). Las 4 secciones son HTML limpio. */
export const SECCIONES_INFORME = [
  { k: 'tecnica', t: 'Técnica empleada', req: false },
  { k: 'hallazgos', t: 'Hallazgos', req: true },
  { k: 'conclusion', t: 'Impresión diagnóstica', req: true },
  { k: 'recomendaciones', t: 'Recomendaciones', req: false },
] as const;
export type SeccionInforme = (typeof SECCIONES_INFORME)[number]['k'];
export type TextosInforme = Record<SeccionInforme, string>;

export interface InformePacs extends TextosInforme {
  id: number; estado: EstadoInformePacs; version: number; firmante_id: number | null; plantilla_id: number | null;
  /** pacs-m2 · F1: marcado como hallazgo crítico, con el hallazgo en una línea. */ critico: boolean; critico_texto: string;
  firmado: string | null; actualizado: string | null; /** Marca exacta de la última escritura (para detectar otra pestaña). */ base: string;
}
export interface VersionInformePacs extends TextosInforme {
  id: number; version: number; firmado: string | null; firmante: string; motivo: string | null;
}
export type ClasePlantillaPacs = 'normal' | 'patologica';
export interface PlantillaInformePacs extends TextosInforme {
  id: number; nombre: string; modalidad: string; tipo: string; clasificacion: ClasePlantillaPacs;
  /** inf-3b: la variante ligada de la otra clasificación (normal ↔ patológica). */ pareja: number | null;
}
/** Lo que necesita la página del informe además del estudio. */
export interface DatosInformePacs {
  informe: InformePacs | null; versiones: VersionInformePacs[];
  plantillas: PlantillaInformePacs[]; /** true = no hay plantillas del tipo y se muestran las de la modalidad. */ deModalidad: boolean;
}
export interface GuardarInformePacs extends TextosInforme {
  estudio_id: number; medico_firmante_id: number | null; plantilla_id: number | null; finalizar: boolean; motivo_cambio?: string; base?: string;
  /** pacs-m1: el médico confirmó firmar pese al aviso del lado. */ lado_confirmado?: boolean;
  /** map-6: el médico confirmó firmar sin el mapa vascular cobrado. */ mapa_confirmado?: boolean;
  /** pacs-m2 · F1: hallazgo crítico (al firmar nace el aviso pendiente). */ critico?: boolean; critico_texto?: string;
}
export interface RespGuardarInformePacs { ok: boolean; msg: string; estado: EstadoInformePacs; version: number; guardado: string; finalizado: boolean; /** Marca de la última escritura: se manda como `base` en el siguiente guardado. */ base: string }

/** Administrador de plantillas (pacs-plantillas-admin.php → /pacs/plantillas). */
export interface PlantillaAdminPacs extends PlantillaInformePacs { activa: boolean; orden: number; actualizado: string | null;
  /** inf-3b: informes que la aplicaron, cuántos ya firmados y la última vez. */ usos: number; firmados: number; ultimoUso: string | null }
/** inf-3b: cómo estaba la plantilla antes de un cambio. */
export interface VersionPlantillaPacs extends TextosInforme { id: number; version: number; nombre: string; clasificacion: ClasePlantillaPacs; motivo: string | null; autor: string; fecha: string }
export interface CategoriaPacs { id: number; modalidad: string; nombre: string; color: string }
export interface DatosPlantillasPacs {
  plantillas: PlantillaAdminPacs[]; categorias: CategoriaPacs[];
  /** Categoría de cada tipo de estudio: modalidad → tipo → id de la categoría. */
  tipoCat: Record<string, Record<string, number>>;
}
