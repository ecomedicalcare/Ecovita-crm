/**
 * Datos FICTICIOS del boceto del Dashboard (dash-0). Nada sale de la base: son números inventados con una forma
 * creíble (más citas de lunes a miércoles, un pico, un día fuera de lo normal) para que Carlos juzgue el diseño.
 * Se borra cuando dash-3 conecte la pantalla real a /api/dashboard/datos.
 */
export interface DiaBoceto {
  k: string;          // fecha ISO
  etq: string;        // «lun 3»
  v: number;          // citas del día
  prev: number;       // mismo día del período anterior (barra fantasma)
  fuera?: string;     // explicación si el día se sale de lo normal
  desglose: { n: string; v: number }[];
  equipo: string[];
}

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const BASE = [0, 22, 20, 19, 17, 15, 6];
const ESTUDIOS = ['Sonografía', 'Doppler', 'EKG', 'Consulta', 'Holter'];
const EQUIPO = ['Dra. Ana Pérez', 'Dr. Luis Gómez', 'Dra. Sofía Ramírez', 'Lic. Marta Díaz', 'Dr. Pedro Núñez'];

/** Ruido fijo (siempre el mismo dibujo) para que las capturas no cambien entre pasadas. */
const ruido = (i: number) => ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;

export const DIAS_BOCETO: DiaBoceto[] = Array.from({ length: 28 }, (_, i) => {
  const f = new Date(2026, 10, 1 + i);
  const dow = f.getDay();
  let v = dow === 0 ? 0 : Math.round((BASE[dow] ?? 0) + ruido(i) * 7 - 2);
  let fuera: string | undefined;
  if (i === 16) { v = 41; fuera = 'Jornada de chequeo de una empresa: 14 evaluaciones fuera de la agenda normal.'; }
  if (i === 22) { v = 4; fuera = 'Feriado: la clínica abrió solo en la mañana.'; }
  const prev = dow === 0 ? 0 : Math.round((BASE[dow] ?? 0) + ruido(i + 40) * 6 - 3);
  const reparto = [0.38, 0.24, 0.17, 0.13];
  return {
    k: f.toISOString().slice(0, 10),
    etq: `${DIAS[dow]} ${f.getDate()}`,
    v, prev, fuera,
    desglose: ESTUDIOS.slice(0, 4).map((n, j) => ({ n, v: Math.round(v * (reparto[j] ?? 0)) })),
    equipo: EQUIPO.slice(0, 2 + (i % 4)),
  };
});

/** Mapa de calor: 6 días (lun–sáb) × 12 horas (7 a. m. – 6 p. m.). */
export const HORAS_CALOR = Array.from({ length: 12 }, (_, i) => 7 + i);
export const DIAS_CALOR = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export const CALOR: number[][] = DIAS_CALOR.map((_, d) => HORAS_CALOR.map((h, j) => {
  if (d === 5 && h > 12) return 0;
  const manana = Math.exp(-((h - 10) ** 2) / 4) * 11, tarde = Math.exp(-((h - 15) ** 2) / 5) * 6;
  return Math.max(0, Math.round((manana + tarde) * (1 - d * 0.09) + ruido(d * 12 + j) * 3 - 1));
}));

export const PERFILES = [
  { valor: 'general', etiqueta: 'Vista general', icono: 'layout-dashboard' },
  { valor: 'medico', etiqueta: 'Mi consulta', icono: 'stethoscope' },
  { valor: 'contabilidad', etiqueta: 'Finanzas', icono: 'chart-pie' },
  { valor: 'recepcion', etiqueta: 'Recepción', icono: 'bell' },
  { valor: 'enfermeria', etiqueta: 'Enfermería', icono: 'heart-pulse' },
];

export const RANGOS = [
  { valor: 'hoy', etiqueta: 'Hoy' }, { valor: '7d', etiqueta: '7 días' }, { valor: '30d', etiqueta: '30 días' },
  { valor: 'mes', etiqueta: 'Mes' }, { valor: 'anio', etiqueta: 'Año' }, { valor: 'mas', etiqueta: 'Más', icono: 'chevron-down' },
];

/** Cola de lo urgente: cada cosa abre el lugar exacto (en el boceto no navega). */
export const URGENTES = [
  { icono: 'file-text', n: 4, t: 'informes de PACS sin firmar', tono: 'warn', permiso: 'puede_ver_pacs' },
  { icono: 'wallet', n: 2, t: 'cobros pendientes de hoy', tono: 'warn', permiso: 'puede_ver_finanzas' },
  { icono: 'shield-check', n: 1, t: 'lote de ARS vence el viernes', tono: 'danger', permiso: 'puede_ver_finanzas' },
  { icono: 'package', n: 3, t: 'insumos bajo el mínimo', tono: 'danger', permiso: 'puede_ver_inventario' },
  { icono: 'calendar-clock', n: 5, t: 'citas de mañana sin confirmar', tono: 'info', permiso: 'puede_ver_citas' },
];

export const PROXIMAS = [
  { h: '9:30', p: 'Paciente de prueba 1', e: 'Sonografía abdominal', est: 'confirmada' },
  { h: '10:00', p: 'Paciente de prueba 2', e: 'Doppler venoso', est: 'pendiente' },
  { h: '10:30', p: 'Paciente de prueba 3', e: 'EKG', est: 'en sala' },
  { h: '11:15', p: 'Paciente de prueba 4', e: 'Consulta', est: 'confirmada' },
];

/** Tarjetas del panel con el permiso que piden (plan §3): sirve para la vista previa de Gestionar usuario. */
export const TARJETAS = [
  { t: 'Agenda y mapa de calor', permiso: 'puede_ver_citas', icono: 'calendar-days' },
  { t: 'Dinero: flujo, métodos y ticket', permiso: 'puede_ver_finanzas', icono: 'coins' },
  { t: 'Servicios y médicos', permiso: 'puede_ver_estadisticas', icono: 'chart-column' },
  { t: 'PACS', permiso: 'puede_ver_pacs', icono: 'monitor' },
  { t: 'Inventario', permiso: 'puede_ver_inventario', icono: 'package' },
  { t: 'Certificados', permiso: 'puede_ver_certificados', icono: 'badge-check' },
  { t: 'Tareas', permiso: 'puede_ver_tareas', icono: 'list-checks' },
  { t: 'Alertas contables', permiso: 'puede_ver_contabilidad', icono: 'triangle-alert' },
  { t: 'Gráficas (sin él, solo los KPIs)', permiso: 'puede_ver_graficos', icono: 'chart-bar' },
];

export const promedio = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.filter((x) => x > 0).length);
