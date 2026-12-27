import type { EstadoPacs, ModalidadPacs, PestanaPacs, PrioridadPacs } from './catalogo.js';
import type { LadoPacs } from './lado.js';

/** PACS · tipos de la lista, el pulso, la historia de imágenes y el estudio. */
export interface FiltrosPacs {
  q: string; tab: PestanaPacs | ''; modalidad: ModalidadPacs | ''; medico: number; urgente: boolean;
  /** pacs-m2: solo hallazgos críticos sin aviso registrado (la campana lleva aquí). */ critico?: boolean;
  desde: string; hasta: string; vigencia: string; vista: 'paciente' | 'estudio';
}
export const FILTROS_PACS0: FiltrosPacs = { q: '', tab: '', modalidad: '', medico: 0, urgente: false, desde: '', hasta: '', vigencia: '', vista: 'paciente' };

/** config = puede_cfg_pacs (Configuraciones › PACS: flujo, vigencia, correo, firma y retención). */
export interface PermisosPacs { crear: boolean; editar: boolean; informar: boolean; eliminar: boolean; config: boolean; papelera: boolean }
export interface MedicoPacs { id: number; nombre: string; apellido: string; sexo: string | null; especialidad: string; subespecialidad: string }
export interface OpcionesPacs {
  perm: PermisosPacs; medicos: MedicoPacs[]; vistaDefecto: 'paciente' | 'estudio'; vigenciaMeses: number;
  /** Tipos de estudio por modalidad desde el catálogo de Ítems (subcategorías con modalidad PACS). */
  tipos: Partial<Record<ModalidadPacs, string[]>>;
}

/** Estado del informe tal como lo guarda pacs.informes. */
export type EstadoInformePacs = 'borrador' | 'final' | 'corregido';
export interface PuntoHistPacs { id: number; m: ModalidadPacs; e: EstadoPacs; f: string }
export interface FilaPacs {
  /** fin-13g: el cobro de su orden (null sin orden, de antes de fin-13 o con fin-13 apagado). */
  cobro?: import('../cobro-clinico.js').CobroFila | null;
  id: number; paciente_id: number; numero: string; modalidad: ModalidadPacs; tipo: string; region: string; prioridad: PrioridadPacs;
  /** pacs-m1 (PAC-7): null = no aplica. */
  lado: LadoPacs | null;
  urgente: boolean; estado: EstadoPacs; solicitado: string; realizado: string | null; entregado: string | null; imagenes: number;
  paciente: { nombre: string; apellido: string; cedula: string; sexo: string; edad: number | null };
  solicitante: string; interpreta: { id: number; nombre: string; sexo: string | null; esp: string } | null;
  informe: { estado: EstadoInformePacs; firmado: string | null; version: number; dias: number | null; firmante: string | null; firmante_sexo: string | null; firmante_id: number | null } | null;
  /** pacs-m2: hay un hallazgo crítico firmado que nadie ha registrado como avisado. */
  critico?: boolean;
  /** Solo en la vista por paciente: la cinta de su historial. */
  hist?: { total: number; desde: string | null; coinciden: number; puntos: PuntoHistPacs[] };
  anterior?: { id: number; tipo: string; fecha: string; medico: string | null; medico_sexo: string | null } | null;
}
export interface PaginaPacs {
  vista: 'paciente' | 'estudio'; items: FilaPacs[]; total: number; total_estudios: number;
  page: number; pages: number; per: number; desde_n: number; hasta_n: number;
}

export interface PulsoPacs {
  kpi: { hoy: number; hoy_urgentes: number; mes: number; mes_ant: number; urgentes: number; por_informar: number; sin_asignar: number; total: number; horas_prom: number };
  /** 30 días: fecha y conteo por modalidad. */
  serie: ({ d: string } & Record<ModalidadPacs, number>)[];
  tabs: Record<PestanaPacs, number>;
  vigencia: { vigente: number; por_vencer: number; vencido: number };
  top: { id: number; nombre: string; n: number; firmados: number }[];
}

export interface EstadisticasPacs {
  por_estado: Partial<Record<EstadoPacs, number>>; por_modalidad: { modalidad: ModalidadPacs; n: number }[];
  por_medico: { nombre: string; n: number; firmados: number }[]; tiempo_promedio_dias: number;
  tendencia: { mes: string; n: number }[]; total: number; urgentes: number; vencidos: number;
}

export interface EstudioLineaPacs {
  id: number; numero: string; modalidad: ModalidadPacs; tipo: string; region: string; lado: LadoPacs | null; estado: EstadoPacs; urgente: boolean;
  solicitado: string; realizado: string | null; entregado: string | null; imagenes: number; solicitante: string;
  interpreta: string | null; interpreta_sexo: string | null; interpreta_esp: string | null;
  informe: FilaPacs['informe']; conclusion: string; thumb: number | null;
}
export interface LineaPacs {
  paciente: { id: number; nombre: string; apellido: string; cedula: string; sexo: string; edad: number | null };
  estudios: EstudioLineaPacs[]; vigenciaMeses: number;
}

export interface ArchivoPacs { id: number; nombre: string; mime: string; es_imagen: boolean; es_collage: boolean; bytes: number; ancho: number | null; alto: number | null; clave: boolean; anotacion: string; orden: number;
  /** pacs-d3: nombre del equipo si la imagen llegó sola por el puente. */
  equipo?: string | null;
  /** pacs-d3b: el clip del ecógrafo tiene su video MP4 (modo=video); la imagen es su primer cuadro. */
  video?: boolean }
export interface EstudioPacs {
  id: number; numero: string; paciente_id: number; cita_id: number | null; modalidad: ModalidadPacs; tipo: string; region: string; lado: LadoPacs | null;
  indicacion: string; urgente: boolean; prioridad: PrioridadPacs; estado: EstadoPacs; equipo: string; observaciones: string; notas_tecnico: string;
  solicitado: string; realizado: string | null; informado: string | null; entregado: string | null; imagenes: number;
  vigencia_dias: number | null; expira: string | null; solicitante: string;
  interpreta: { id: number; nombre: string; sexo: string | null; esp: string; exequatur: string } | null;
  paciente: { nombre: string; apellido: string; cedula: string; pasaporte: string; sexo: string; edad: number | null; telefono: string; email: string };
  informe: { id: number; estado: EstadoInformePacs; version: number; firmado: string | null; conclusion: string; firmante: string | null; firmante_sexo: string | null } | null;
  archivos: ArchivoPacs[];
  /** pacs-m2 · F1: el último aviso de hallazgo crítico del estudio (pendiente o ya avisado). */
  critico?: import('./critico.js').CriticoPacs | null;
  /** pacs-m2 · F5: adendas firmadas de la versión vigente del informe, de la más vieja a la más nueva. */
  adendas?: import('./critico.js').AdendaPacs[];
  /** pl-pacs2: con qué empieza un collage nuevo (el diseño de la hoja de imágenes en uso; null: lo de siempre). */
  collage_inicio?: import('../documento-collage.js').CollageInicio | null;
  /** pacs-d3 (Carlos: «Solo si no hay Worklist»): las imágenes se unieron por el número escrito en el ID del paciente;
   *  hay que confirmar el paciente antes de firmar. Trae lo que el equipo escribió. */
  confirmar_paciente?: { id_equipo: string; nombre_equipo: string } | null;
  /** pacs-d3c: las medidas que mandó el ecógrafo (DICOM SR), del más viejo al más nuevo. */
  medidas_equipo?: import('./medidas-equipo.js').InformeEquipo[];
  /** pacs-d6: imágenes originales de este estudio que ya están en el visor avanzado; null = visor apagado o estudio sin DICOM. */
  visor_nube?: number | null;
}

export interface ActividadPacs { tipo: string; fecha: string; detalle: string; version?: number; motivo?: string | null; destino?: string | null }

export interface NuevoEstudioPacs {
  paciente_id: number; modalidad: ModalidadPacs; tipo_estudio: string; region_anatomica: string; lado: LadoPacs | null; medico_solicitante_texto: string;
  medico_interpreta_id: number | null; equipo_utilizado: string; indicacion_clinica: string; prioridad: PrioridadPacs; urgente: boolean;
  notas_tecnico: string; imagenes_vigencia_dias: number | null;
}
export interface PacienteBuscaPacs { id: number; nombre: string; apellido: string; cedula: string; pasaporte: string; sexo: string; edad: number | null }
