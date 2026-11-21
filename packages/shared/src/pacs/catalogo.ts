/**
 * PACS · catálogos compartidos (pacs.php: $MODAL, $ESTADOS, prioridades y vigencias). Una sola fuente para la API y la web.
 * Los colores de modalidad y estado son semánticos (identifican la modalidad o el estado), no el acento del módulo.
 */
export const MODALIDADES_PACS = ['ECO', 'RX', 'TAC', 'RMN', 'OTR'] as const;
export type ModalidadPacs = (typeof MODALIDADES_PACS)[number];
export const MODALIDAD_PACS: Record<ModalidadPacs, { l: string; ico: string; color: string }> = {
  ECO: { l: 'Ecografía', ico: 'audio-waveform', color: '#0891b2' },
  RX: { l: 'Radiografía', ico: 'scan-line', color: '#7c3aed' },
  TAC: { l: 'Tomografía', ico: 'scan', color: '#c2410c' },
  RMN: { l: 'Resonancia', ico: 'magnet', color: '#16a34a' },
  OTR: { l: 'Otro', ico: 'microscope', color: '#64748b' },
};

/** Orden del flujo: no se retrocede (salvo cancelar). */
export const ESTADOS_PACS = ['solicitado', 'en_proceso', 'completado', 'informado', 'entregado', 'cancelado'] as const;
export type EstadoPacs = (typeof ESTADOS_PACS)[number];
export type TonoPacs = 'info' | 'warn' | 'viol' | 'ok' | 'danger';
export const ESTADO_PACS: Record<EstadoPacs, { l: string; ico: string; tono: TonoPacs; color: string }> = {
  solicitado: { l: 'Solicitado', ico: 'clipboard-list', tono: 'info', color: '#2563eb' },
  en_proceso: { l: 'En proceso', ico: 'loader', tono: 'warn', color: '#d97706' },
  completado: { l: 'Completado', ico: 'image', tono: 'viol', color: '#7c3aed' },
  informado: { l: 'Informado', ico: 'file-check-2', tono: 'ok', color: '#059669' },
  entregado: { l: 'Entregado', ico: 'package-check', tono: 'ok', color: '#0f766e' },
  cancelado: { l: 'Cancelado', ico: 'ban', tono: 'danger', color: '#dc2626' },
};
/** Estado siguiente del flujo (el paso que ofrece el visor), o null. */
export const siguienteEstadoPacs = (e: EstadoPacs): EstadoPacs | null =>
  ({ solicitado: 'en_proceso', en_proceso: 'completado', completado: 'informado', informado: 'entregado' } as Partial<Record<EstadoPacs, EstadoPacs>>)[e] ?? null;

/** Pestañas de la lista (todos + un estado cada una). */
export const PESTANAS_PACS = ['todos', ...ESTADOS_PACS] as const;
export type PestanaPacs = (typeof PESTANAS_PACS)[number];

export const PRIORIDADES_PACS = ['normal', 'urgente', 'stat'] as const;
export type PrioridadPacs = (typeof PRIORIDADES_PACS)[number];
export const PRIORIDAD_PACS: Record<PrioridadPacs, { l: string; ico: string; color: string }> = {
  normal: { l: 'Normal', ico: 'circle', color: '#0891b2' },
  urgente: { l: 'Urgente', ico: 'siren', color: '#d97706' },
  stat: { l: 'STAT · inmediato', ico: 'zap', color: '#dc2626' },
};

/** Vigencia de las imágenes al crear el estudio (días; null = sin vencimiento). */
export const VIGENCIAS_IMAGENES_PACS: { v: number | null; l: string }[] = [
  { v: null, l: 'Sin vencimiento' }, { v: 90, l: '3 meses' }, { v: 180, l: '6 meses' }, { v: 365, l: '1 año' },
];

/** Filtro de vigencia del informe firmado (meses configurables, `pacs_vigencia_meses`, 6 por defecto). */
export const VIGENCIAS_INFORME_PACS = ['vigente', 'por_vencer', 'vencido', 'sin_informe'] as const;
export type VigenciaInformePacs = (typeof VIGENCIAS_INFORME_PACS)[number];
export const VIGENCIA_PACS_MESES0 = 6;
export const DIAS_POR_VENCER_PACS = 30;

/** Tipos de estudio de respaldo cuando el catálogo de Ítems no tiene subcategorías con modalidad PACS. */
export const TIPOS_RESPALDO_PACS: Record<ModalidadPacs, string[]> = {
  ECO: ['Ecografía Abdominal', 'Otra Ecografía'], RX: ['Radiografía de Tórax', 'Otra Radiografía'],
  TAC: ['TAC de Cráneo', 'Otro TAC'], RMN: ['RMN de Cerebro', 'Otra RMN'], OTR: ['Otro estudio', 'Densitometría Ósea', 'Mamografía'],
};

/** pacs_titulo_estudio: un tipo escrito TODO EN MAYÚSCULAS se muestra en tipo título. */
export function tituloEstudioPacs(t: string | null | undefined): string {
  const s = (t ?? '').trim();
  if (!s || s !== s.toLocaleUpperCase('es')) return s;
  return s.toLocaleLowerCase('es').replace(/(^|[\s(/-])(\p{L})/gu, (_m, a: string, b: string) => a + b.toLocaleUpperCase('es'));
}

/** «Dr.», «Dra.» o «Dr(a).» según el sexo. */
export const drPacs = (sexo: string | null | undefined) => (sexo === 'F' ? 'Dra.' : sexo === 'M' ? 'Dr.' : 'Dr(a).');

/** «3 meses», «2 semanas», «1 año y 2 meses» entre dos fechas (YYYY-MM-DD…). */
export function lapsoPacs(a: string, b: string): string {
  const d = (x: string) => new Date(`${x.slice(0, 10)}T12:00:00`).getTime();
  const dias = Math.abs(Math.round((d(b) - d(a)) / 864e5));
  if (dias < 1) return 'el mismo día';
  if (dias < 14) return `${dias} ${dias === 1 ? 'día' : 'días'}`;
  if (dias < 60) return `${Math.round(dias / 7)} semanas`;
  const m = Math.round(dias / 30.44);
  if (m < 12) return `${m} meses`;
  const y = Math.floor(m / 12), r = m % 12;
  return `${y} ${y === 1 ? 'año' : 'años'}${r ? ` y ${r} ${r === 1 ? 'mes' : 'meses'}` : ''}`;
}
