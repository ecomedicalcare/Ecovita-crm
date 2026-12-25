/**
 * Dashboard (docs/plan-dashboard.md · ficha docs/modulos/dashboard.md). dash-2: la API `/api/dashboard/datos` devuelve solo
 * los bloques que el usuario puede ver (como dashboard-data.php), cada uno con su estado para que, si uno falla, los demás
 * se vean igual. Los perfiles salen de includes/dash-perfil.php: el perfil solo cambia el ORDEN y el foco; qué datos ve
 * cada usuario lo deciden sus permisos, nunca el rol.
 */
import type { CitasRep, FinanzasRep, Hallazgo, KpiClave, KpiRep, RangoInfo } from './reportes.js';
import type { PermisoPedido } from './permisos.js';
import { TARJETAS_MEDICO, type MedicoDash, type TarjetaMedico } from './dashboard-medico.js';
import { TARJETAS_RECEPCION, type RecepcionDash, type TarjetaRecepcion } from './dashboard-recepcion.js';
import type { PanelesPorRol, TarjetaPanel } from './dashboard-tarjetas.js';
import { z } from 'zod';

export type PerfilDash = 'general' | 'medico' | 'contabilidad' | 'recepcion' | 'enfermeria';
export type SeccionDash = 'pulso' | 'ecf' | 'principal' | 'calor' | 'explora' | 'modulos' | TarjetaMedico | TarjetaRecepcion;
/** Los 10 del PHP más los módulos propios de Ecognia (Carlos, 28-nov: el panel conectado a todos los módulos). */
export type ModuloDashId = 'pacientes' | 'medicos' | 'empresas' | 'evaluacion' | 'notas' | 'documentos' | 'items' | 'certificados' | 'pacs' | 'recetas'
  | 'ars' | 'ventas' | 'compras' | 'inventario' | 'contabilidad' | 'historia' | 'tareas';

export interface PerfilDef { nombre: string; lema: string; icono: string; accesos: string[]; secciones: SeccionDash[]; modulos: ModuloDashId[] }
export const PERFILES_DASH: Record<PerfilDash, PerfilDef> = {
  general: { nombre: 'Vista general', lema: 'Todo el centro de un vistazo', icono: 'layout-dashboard',
    accesos: ['agenda', 'pacientes', 'pacs', 'certificados', 'finanzas', 'reportes', 'usuarios', 'configuracion'],
    secciones: ['pulso', 'ecf', 'principal', 'calor', 'explora', 'modulos'], modulos: [] },
  medico: { nombre: 'Mi consulta', lema: 'Solo tus pacientes, tus consultas y tus documentos', icono: 'stethoscope',
    accesos: ['consultorio', 'agenda', 'pacientes', 'historia_clinica', 'notas_evolucion', 'pacs', 'indicaciones', 'certificados', 'evaluacion_medica'],
    // con-5 (docs/plan-consultorio.md §4.2): solo lo suyo; nada del centro ni módulos
    secciones: TARJETAS_MEDICO.map(([k]) => k), modulos: [] },
  contabilidad: { nombre: 'Finanzas', lema: 'Cobros, gastos y flujo de efectivo', icono: 'chart-pie',
    accesos: ['finanzas', 'contabilidad', 'gasto_express', 'facturacion', 'reportes', 'item', 'inventario', 'agenda'],
    secciones: ['pulso', 'ecf', 'principal', 'explora', 'modulos', 'calor'], modulos: ['contabilidad', 'ventas', 'ars', 'compras', 'inventario', 'items', 'empresas', 'medicos'] },
  recepcion: { nombre: 'Recepción', lema: 'Llegadas, cobros y las citas de mañana', icono: 'bell',
    accesos: ['agenda', 'tareas', 'pacientes', 'certificados', 'documentos_legales', 'facturacion', 'empresas', 'gasto_express'],
    // con-7 (docs/plan-consultorio.md §4.3): lo de hoy y lo de mañana; nada del centro ni módulos
    secciones: TARJETAS_RECEPCION.map(([k]) => k), modulos: [] },
  enfermeria: { nombre: 'Enfermería', lema: 'Pacientes de hoy, evaluaciones y notas', icono: 'heart-pulse',
    accesos: ['agenda', 'pacientes', 'evaluacion_medica', 'notas_evolucion', 'indicaciones', 'pacs', 'tareas', 'vademecum'],
    secciones: ['principal', 'modulos', 'calor', 'pulso', 'explora', 'ecf'], modulos: ['evaluacion', 'notas', 'historia', 'inventario', 'tareas', 'pacientes', 'pacs'] },
};

/** Rol → perfil (dashPerfilDeRol). Un rol nuevo o desconocido cae en la vista general. */
export const perfilDeRol = (rol: string | null | undefined): PerfilDash =>
  (({ superadmin: 'general', admin: 'general', medico: 'medico', contabilidad: 'contabilidad', asistente: 'recepcion', enfermera: 'enfermeria' } as
    Record<string, PerfilDash>)[String(rol ?? '').trim().toLowerCase()] ?? 'general');
/**
 * El perfil sin vista fijada (con-6): quien está unido a la ficha de un médico activo ve «Mi consulta», porque las cuentas
 * se crean como Personal o Solo lectura y su rol no lo dice. El superadmin y el administrador siguen con el centro.
 */
export const perfilAutomatico = (rol: string | null | undefined, fichaMedico: boolean): PerfilDash =>
  fichaMedico && !['superadmin', 'admin'].includes(String(rol ?? '').trim().toLowerCase()) ? 'medico' : perfilDeRol(rol);
export const esPerfilDash = (v: unknown): v is PerfilDash => typeof v === 'string' && v in PERFILES_DASH;

/**
 * Permiso de cada bloque. Es el «o» de dashboard-data.php más lo del plan §3 (Finanzas también con «Ver finanzas»).
 * El superadmin ve todo.
 */
export const PERMISOS_BLOQUE_DASH: Record<'agenda' | 'finanzas' | 'ecf' | ModuloDashId, PermisoPedido[]> = {
  agenda: ['puede_ver_citas'],
  ecf: ['puede_ver_facturas', 'puede_ver_contabilidad'],
  finanzas: ['puede_ver_finanzas', 'puede_ver_contabilidad', 'puede_ver_reportes'],
  pacientes: ['puede_ver_pacientes'], medicos: ['puede_ver_medicos'], empresas: ['puede_ver_empresas'],
  evaluacion: ['puede_ver_evaluaciones'], notas: ['puede_ver_evaluaciones', 'puede_ver_historia_clinica'],
  documentos: ['puede_ver_documentos_legales'], items: ['puede_ver_items'], certificados: ['puede_ver_certificados'],
  pacs: ['puede_ver_pacs'], recetas: ['puede_ver_indicaciones', 'puede_ver_medicos'],
  // Módulos de Ecognia: el mismo permiso con el que se entra a cada uno (apps/web/src/modulos/registro.ts)
  ars: ['puede_ver_facturas'], ventas: ['puede_ver_facturas'], compras: ['puede_ver_contabilidad'], inventario: ['puede_ver_inventario'],
  contabilidad: ['puede_ver_contabilidad'], historia: ['puede_ver_historia_clinica'], tareas: ['puede_ver_tareas'],
};

/** Un bloque: o trae sus datos, o el motivo por el que falló (la pantalla muestra «Reintentar» solo en ese). */
export type BloqueDash<T> = { ok: true; d: T; ms: number } | { ok: false; error: string; ms: number };

/** Un día (o semana, o mes) de la gráfica principal, listo para BarrasEstado y su burbuja. */
export interface PuntoDash {
  k: string; v: number; previo: number | null;
  /** Explicación si se sale de lo normal (más de 2 desviaciones del promedio de ese día de la semana). */
  fuera: string | null;
  desglose: { n: string; v: number }[]; medicos: string[];
  /** Feriados y ausencias de médicos de ese día (dash-6): marcas en la gráfica. */
  anotaciones: string[];
}
/** Cita de mañana con riesgo de no venir (dash-6): para llamar primero. */
export interface RiesgoDash { id: number; fecha: string; paciente: string; estudio: string; nivel: 'alto' | 'medio'; motivo: string }
export interface ProximaDash { id: number; fecha: string; paciente: string; estudio: string; estado: string }
export interface AgendaDash {
  citas: CitasRep;
  hoy: { total: number; por_atender: number; desglose: Record<string, number> };
  proximas: ProximaDash[];
  /** Citas de mañana con riesgo de inasistencia (solo las del médico en «Mías»). */
  riesgo: RiesgoDash[];
  puntos: PuntoDash[];
  /** Clave del punto mayor (la burbuja arranca ahí). */
  pico: string | null;
  inasistencia: { v: number; prev: number | null; delta: number | null };
}
/** Explorar (dash-8, paridad con dashboard.js › renderExplora): ingresos por médico, origen, cuentas y movimientos. */
export interface ExploraDash {
  medicos: { k: string; t: number; n: number }[];
  origen: { k: string; t: number; n: number }[];
  cuentas: { tipo: 'caja' | 'banco'; nombre: string; cuenta: string; saldo: number }[];
  movimientos: { origen: string; tipo: string; t: number; n: number; entrada: boolean }[];
  borradores: number;
}
export interface FinanzasDash extends FinanzasRep {
  explora: ExploraDash | null;
  hoy: { v: number; ayer: number; delta: number | null };
  disponible: { total: number; cajas: number; bancos: number } | null;
  proyectado: { t: number; n: number };
}
export interface KpiModulo { id: string; label: string; v: number | null; icono: string; tono: string; fmt: 'num' | 'dec' | 'pct' | 'money'; delta: number | null; url?: string }
export interface ModuloDash { id: ModuloDashId; titulo: string; icono: string; url: string; tono: string; kpis: KpiModulo[]; serie: number[] | null; dist: { k: string; n: number }[] | null;
  /** Título de cada distribución y una segunda (PACS: modalidad y estado). */
  dist_t?: string; dist2?: { k: string; n: number }[] | null; dist2_t?: string }
export interface AlertaDash { nivel: 'danger' | 'warning' | 'info'; icono: string; titulo: string; valor: string; detalle: string; url: string }

export interface DatosDash {
  generado: string;
  rango: RangoInfo;
  keys: string[];
  perfil: { id: PerfilDash; propio: PerfilDash; ver_como: boolean };
  /** Tarjetas que el superadmin le otorgó (con-6): solo estas salen, aunque sus permisos den para más. */
  otorgadas: TarjetaPanel[];
  permisos: { agenda: boolean; finanzas: boolean; ecf: boolean; graficos: boolean; estadisticas: boolean; modulos: ModuloDashId[] };
  kpis: Partial<Record<KpiClave, KpiRep>>;
  hallazgos: Hallazgo[];
  agenda: BloqueDash<AgendaDash> | null;
  finanzas: BloqueDash<FinanzasDash> | null;
  modulos: BloqueDash<ModuloDash[]> | null;
  /** e-CF ante la DGII (con «Ver facturas»). */
  ecf: BloqueDash<EcfDash> | null;
  alertas: AlertaDash[];
  /** Panel del médico: sus seis tarjetas (con-5). Con este perfil los bloques del centro vienen en null. */
  medico: MedicoDash | null;
  /** Panel de Recepción: sus cinco tarjetas (con-7). También con los bloques del centro en null. */
  recepcion: RecepcionDash | null;
  /** «Mías/Todas» del panel del médico: solo para el superadmin que también es médico (con-5). */
  mios: { disponible: boolean; activo: boolean };
  /** «Mi panel» del usuario y si puede cambiarlo (permiso + lo que fijó Gestionar usuario). */
  mi_panel: MiPanelDash & { puede: boolean };
  /** Metas de Configuraciones › Mi empresa › Metas del panel (null = sin meta). */
  metas: MetasDash;
  /** Solo el superadmin: qué bloques fallaron y por qué. */
  diagnostico?: string[];
}

/** Gestionar usuario › «Panel principal» (dash-5): vista fijada (null = automática por el rol) y sus permisos para la vista previa. */
export interface PanelUsuarioDash { rol: string; automatica: PerfilDash; vista: PerfilDash | null; personalizar: boolean; permisos: string[];
  /** Las marcadas para él (null = las de su perfil) y las de cada perfil (Paneles por rol). */
  otorgadas: TarjetaPanel[] | null; por_rol: PanelesPorRol }

/** «Mi panel» (dash-6): orden de las secciones, lo que se oculta (secciones o módulos) y los módulos fijados primero. */
export interface MiPanelDash { orden: SeccionDash[]; ocultas: string[]; fijados: ModuloDashId[] }
export const SECCIONES_DASH: [SeccionDash, string][] = [['pulso', 'Pulso (indicadores)'], ['ecf', 'Facturación electrónica (e-CF)'], ['principal', 'Gráfica principal y Hoy'], ['calor', 'Mapa de calor'],
  ['explora', 'Explorar'], ['modulos', 'Tus módulos'], ...[...TARJETAS_MEDICO, ...TARJETAS_RECEPCION].map(([k, n]): [SeccionDash, string] => [k, n])];
export function sanearMiPanel(x: unknown): MiPanelDash {
  const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>, lista = (v: unknown) => (Array.isArray(v) ? v.filter((s) => typeof s === 'string').slice(0, 40) as string[] : []);
  const secs = SECCIONES_DASH.map(([k]) => k), orden = lista(o.orden).filter((s): s is SeccionDash => secs.includes(s as SeccionDash));
  return { orden: [...new Set(orden)], ocultas: [...new Set(lista(o.ocultas))], fijados: [...new Set(lista(o.fijados))] as ModuloDashId[] };
}

export interface EcfDash {
  modo: 'papel' | 'electronico'; ambiente: 'pruebas' | 'certificacion' | 'produccion';
  aceptados: number; condicionales: number; monto_aceptado: number; rechazados: number; rechazados_total: number;
  esperando: number; cola: number; con_error: number; atrasados: number; sin_enviar: number; anecf: number;
}

export interface MetasDash { citas_dia: number | null; inasistencia: number | null; ingreso_mes: number | null; ocupacion: number | null; informe_horas: number | null }

/**
 * Período personalizado del panel (M3, FRM-001): las dos fechas, en orden y hasta 1,100 días, como recorta la API
 * (reportes/rango.ts). La pantalla avisa bajo el campo en vez de dejar que la API las invierta o recorte sin decir nada.
 */
const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/;
export const DIAS_MAX_RANGO = 1100;
export const rangoPersonalizadoSchema = z.object({
  desde: z.string().regex(FECHA_ISO, 'Elige la fecha de inicio.'),
  hasta: z.string().regex(FECHA_ISO, 'Elige la fecha de fin.'),
}).superRefine((r, c) => {
  const dias = (Date.parse(`${r.hasta}T12:00:00Z`) - Date.parse(`${r.desde}T12:00:00Z`)) / 86_400_000;
  if (dias < 0) c.addIssue({ code: 'custom', path: ['hasta'], message: '«Hasta» no puede ser antes de «Desde».' });
  else if (dias > DIAS_MAX_RANGO) c.addIssue({ code: 'custom', path: ['hasta'], message: 'El período puede tener hasta 1,100 días: acorta las fechas.' });
});
