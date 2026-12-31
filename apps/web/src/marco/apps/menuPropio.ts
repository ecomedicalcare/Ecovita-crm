import { VISTAS_VENTAS } from '@ecovita/shared';

/**
 * Menú propio de cada módulo en la vista aplicaciones (map-4, docs/plan-modo-aplicaciones.md §3; Carlos aprobó la maqueta
 * el 31-dic-2026), como el menú de cada app de Odoo: las secciones del módulo, Informes y Configuración arriba, y su
 * acción principal a la derecha. Los módulos vecinos pasan al nombre del módulo («Facturación ▾»). Un módulo sin menú
 * propio sigue con la barra de módulos vecinos. Puro (sin React) para poder probarlo: el permiso llega como función.
 * Facturación (piloto), Agenda, Pacientes, Historia clínica, los documentos médicos, Finanzas, Maestros, Reportes, PACS, Nómina y Tareas; los demás se suman aquí, uno por ronda.
 */
export interface EnlaceMenu { l: string; i: string; href: string; p?: string | readonly string[] }
export type EntradaMenu = EnlaceMenu | { l: string; i: string; items: EnlaceMenu[] };
export interface MenuPropio { entradas: EntradaMenu[]; accion?: EnlaceMenu }

const CALENDARIO: [string, string, string][] = [['day', 'Día', 'calendar-clock'], ['week', 'Semana', 'calendar-range'], ['month', 'Mes', 'calendar'], ['year', 'Año', 'calendar-days']];
const LISTAS: [string, string, string][] = [['', 'Todos', 'users-round'], ['nuevos', 'Nuevos (30 días)', 'sparkles'], ['sin_hc', 'Sin historia clínica', 'clipboard-x'],
  ['con_hc', 'Con historia clínica', 'clipboard-check'], ['estudio', 'Estudio pendiente', 'microscope'], ['cert', 'Certificado vigente', 'scroll-text'], ['receta', 'Receta activa', 'pill']];
const EXPEDIENTES: [string, string, string][] = [['todos', 'Todos', 'folder-heart'], ['mios', 'Mis pacientes', 'user-round-check'], ['borradores', 'Borradores', 'file-pen-line'],
  ['control', 'Control pendiente', 'calendar-clock'], ['alergias', 'Con alergias', 'shield-alert'], ['sin_consulta', 'Sin consultas', 'circle-dashed']];
const HC = ['puede_crear_historia_clinica', 'puede_editar_historia_clinica'] as const;
const CERT: [string, string, string][] = [['', 'Todos', 'layers'], ['borrador', 'Borradores', 'file-pen-line'], ['activo', 'Activos', 'circle-check'], ['vencido', 'Vencidos', 'timer-off'], ['anulado', 'Anulados', 'ban']];
const LEGALES: [string, string, string][] = [['', 'Todos', 'layers'], ['firmado', 'Firmados', 'circle-check'], ['revocado', 'Revocados', 'undo-2'], ['anulado', 'Anulados', 'ban']];
const porEstado = (base: string, xs: [string, string, string][]) => xs.map(([v, l, i]) => ({ l, i, href: v ? `${base}?estado=${v}` : base }));
const RECETAS: [string, string, string][] = [['', 'Todas', 'layers'], ['receta', 'Recetas', 'pill'], ['reposo', 'Reposo', 'bed'], ['dieta', 'Dieta', 'salad'], ['general', 'General', 'clipboard-list']];
const ORDENES: [string, string, string][] = [['', 'Todas', 'layers'], ['estudios', 'Estudios', 'scan-line'], ['laboratorio', 'Laboratorio', 'flask-conical'], ['referimientos', 'Referimientos', 'stethoscope']];
const porPestana = (base: string, xs: [string, string, string][]) => xs.map(([v, l, i]) => ({ l, i, href: v ? `${base}?pestana=${v}` : base }));
const CFG_INDICACIONES: EnlaceMenu = { l: 'Configuración', i: 'settings', href: '/configuracion/documentos?s=indicaciones', p: 'puede_ver_configuracion' };
/** Secciones por ?tab=; la de fábrica (`defecto`) va sin parámetro, como la escribe su página. */
const porTab = (base: string, defecto: string, xs: [string, string, string][]) => xs.map(([v, l, i]) => ({ l, i, href: v === defecto ? base : `${base}?tab=${v}` }));
const porVista = (base: string, defecto: string, xs: [string, string, string][]) => xs.map(([v, l, i]) => ({ l, i, href: v === defecto ? base : `${base}?vista=${v}` }));
const CONTACTOS = ['puede_ver_facturas', 'puede_ver_inventario', 'puede_ver_contabilidad'] as const;

export const MENUS_PROPIOS: Readonly<Record<string, MenuPropio>> = {
  agenda: {
    entradas: [
      { l: 'Calendario', i: 'calendar', items: CALENDARIO.map(([v, l, i]) => ({ l, i, href: `/agenda?vista=${v}` })) },
      { l: 'Lista', i: 'list', href: '/agenda?vista=list' },
      { l: 'Médicos', i: 'stethoscope', href: '/agenda?vista=medicos' },
      { l: 'Sala de espera', i: 'armchair', href: '/agenda?vista=sala' },
      { l: 'Tareas', i: 'list-checks', href: '/tareas', p: 'puede_ver_tareas' },
      { l: 'Informes', i: 'chart-column', href: '/reportes?tab=citas', p: 'puede_ver_reportes' },
      { l: 'Configuración', i: 'settings', href: '/configuracion/empresa?s=horarios', p: 'puede_ver_configuracion' },
    ],
    accion: { l: 'Nueva cita', i: 'calendar-plus', href: '/agenda?nueva=1', p: 'puede_crear_citas' },
  },
  pacientes: {
    entradas: [
      { l: 'Lista', i: 'users-round', items: LISTAS.map(([c, l, i]) => ({ l, i, href: c ? `/pacientes?chip=${c}` : '/pacientes' })) },
      { l: 'Incompletos', i: 'circle-dashed', href: '/pacientes?chip=incompletos' },
      { l: 'Con saldo', i: 'wallet', href: '/pacientes?chip=saldo' },
      { l: 'Formulario completo', i: 'file-plus-2', href: '/pacientes/nuevo', p: 'puede_crear_pacientes' },
      { l: 'Informes', i: 'chart-column', href: '/reportes?tab=pacientes', p: 'puede_ver_reportes' },
      { l: 'Configuración', i: 'settings', href: '/configuracion/documentos?s=hc', p: 'puede_ver_configuracion' },
    ],
    accion: { l: 'Nuevo paciente', i: 'zap', href: '/pacientes?nuevo=1', p: 'puede_crear_pacientes' },
  },
  historia_clinica: {
    entradas: [
      { l: 'Expedientes', i: 'folder-heart', items: EXPEDIENTES.map(([v, l, i]) => ({ l, i, href: v === 'todos' ? '/historia-clinica' : `/historia-clinica?vista=${v}` })) },
      { l: 'Mis pacientes', i: 'user-round-check', href: '/historia-clinica?vista=mios' },
      { l: 'Control pendiente', i: 'calendar-clock', href: '/historia-clinica?vista=control' },
      { l: 'Nueva historia', i: 'folder-plus', href: '/historia-clinica?crear=1', p: 'puede_crear_historia_clinica' },
      { l: 'Configuración', i: 'settings', href: '/configuracion/documentos?s=hc', p: 'puede_ver_configuracion' },
    ],
    accion: { l: 'Atender paciente', i: 'stethoscope', href: '/historia-clinica?atender=1', p: HC },
  },
  certificados: {
    entradas: [
      { l: 'Certificados', i: 'scroll-text', items: porEstado('/certificados', CERT) },
      { l: 'Por vencer', i: 'clock', href: '/certificados?estado=por_vencer' },
      { l: 'Configuración', i: 'settings', href: '/configuracion/documentos?s=certificados', p: 'puede_ver_configuracion' },
    ],
    accion: { l: 'Nuevo certificado', i: 'plus', href: '/certificados?nuevo=1', p: 'puede_crear_certificados' },
  },
  documentos_legales: {
    entradas: [
      { l: 'Documentos', i: 'file-signature', items: porEstado('/medico-legales', LEGALES) },
      { l: 'Por firmar', i: 'hourglass', href: '/medico-legales?estado=pendiente' },
      { l: 'Configuración', i: 'settings', href: '/configuracion/documentos?s=legales', p: 'puede_ver_configuracion' },
    ],
    accion: { l: 'Nuevo documento', i: 'plus', href: '/medico-legales?nuevo=1', p: 'puede_crear_documentos_legales' },
  },
  recetas: {
    entradas: [
      { l: 'Documentos', i: 'pill', items: porPestana('/recetas', RECETAS) },
      { l: 'Reposo', i: 'bed', href: '/recetas?pestana=reposo' },
      { l: 'Nueva indicación', i: 'clipboard-plus', href: '/recetas?nueva=1', p: 'puede_crear_indicaciones' },
      CFG_INDICACIONES,
    ],
    accion: { l: 'Nueva receta', i: 'pill', href: '/recetas?nueva=receta', p: 'puede_crear_indicaciones' },
  },
  ordenes: {
    entradas: [
      { l: 'Órdenes', i: 'flask-conical', items: porPestana('/ordenes', ORDENES) },
      { l: 'Estudios', i: 'scan-line', href: '/ordenes?pestana=estudios' },
      { l: 'Laboratorio', i: 'flask-conical', href: '/ordenes?pestana=laboratorio' },
      { l: 'Referimientos', i: 'stethoscope', href: '/ordenes?pestana=referimientos' },
      CFG_INDICACIONES,
    ],
    accion: { l: 'Nueva orden', i: 'clipboard-plus', href: '/ordenes?nueva=1', p: 'puede_crear_indicaciones' },
  },
  compras: {
    entradas: [
      ...porTab('/compras', 'facturas', [['facturas', 'Facturas de proveedor', 'file-text'], ['606', 'Formato 606', 'file-spreadsheet']]),
      { l: 'Informes', i: 'chart-column', href: '/reportes?tab=comercial', p: 'puede_ver_reportes' },
      { l: 'Configuración', i: 'settings', href: '/configuracion/finanzas?s=compras', p: 'puede_ver_configuracion' },
    ],
  },
  tesoreria: {
    entradas: porTab('/tesoreria', 'cuentas', [['cuentas', 'Cuentas', 'landmark'], ['gastos', 'Gastos', 'receipt'], ['cxp', 'Por pagar', 'hourglass'], ['cxc', 'Por cobrar', 'hand-coins'],
      ['conciliacion', 'Conciliación', 'scale'], ['tasas', 'Tasas de cambio', 'trending-up']]),
  },
  contabilidad: {
    entradas: [
      ...porTab('/contabilidad', 'resumen', [['resumen', 'Resumen', 'layout-dashboard']]),
      { l: 'Libros', i: 'book-open', items: porTab('/contabilidad', 'resumen', [['asientos', 'Asientos', 'book-open'], ['mayor', 'Mayor', 'library'], ['cuentas', 'Plan de cuentas', 'list-tree']]) },
      ...porTab('/contabilidad', 'resumen', [['periodos', 'Períodos', 'calendar-range'], ['reportes', 'Reportes', 'chart-column'], ['catalogos', 'Catálogos', 'tags']]),
      { l: 'Configuración', i: 'settings', href: '/configuracion/finanzas?s=contabilidad', p: 'puede_cfg_contabilidad' },
    ],
  },
  contactos: {
    entradas: [
      ...porVista('/contactos', 'todos', [['todos', 'Todos', 'contact'], ['clientes', 'Clientes', 'user-check'], ['proveedores', 'Proveedores', 'truck'], ['inactivos', 'Inactivos', 'archive']]),
      { l: 'Configuración', i: 'settings', href: '/configuracion/maestros?s=contactos', p: 'puede_ver_configuracion' },
    ],
    accion: { l: 'Nuevo contacto', i: 'plus', href: '/contactos?nuevo=1', p: ['puede_crear_facturas', 'puede_editar_inventario', 'puede_crear_contabilidad'] },
  },
  inventario: {
    entradas: [
      { l: 'Artículos', i: 'boxes', items: porVista('/inventario', 'todos', [['todos', 'Todos', 'boxes'], ['agotados', 'Agotados', 'package-x'], ['vencer', 'Por vencer', 'calendar-clock'],
        ['sin_registro', 'Sin registrar', 'circle-dashed'], ['inactivos', 'Inactivos', 'eye-off']]) },
      { l: 'Por reponer', i: 'shopping-cart', href: '/inventario?vista=reponer' },
      { l: 'Movimientos', i: 'arrow-left-right', href: '/inventario?vista=movimientos' },
      { l: 'Informes', i: 'chart-column', href: '/reportes?tab=inventario', p: 'puede_ver_reportes' },
      { l: 'Configuración', i: 'settings', href: '/configuracion/maestros?s=inventario', p: 'puede_ver_configuracion' },
    ],
    accion: { l: 'Nuevo artículo', i: 'plus', href: '/inventario?nuevo=1', p: 'puede_editar_inventario' },
  },
  reportes: {
    entradas: [
      { l: 'Resumen', i: 'layout-grid', href: '/reportes' },
      { l: 'Clínicos', i: 'stethoscope', items: porTab('/reportes', 'resumen', [['citas', 'Citas', 'calendar-check'], ['pacientes', 'Pacientes', 'users'], ['medicos', 'Médicos', 'stethoscope']]) },
      { l: 'Dinero', i: 'wallet', items: porTab('/reportes', 'resumen', [['finanzas', 'Finanzas', 'wallet'], ['comercial', 'Comerciales', 'briefcase'], ['produccion', 'Producción y caja', 'hand-coins'], ['contables', 'Contables y fiscales', 'calculator']]) },
      { l: 'Inventario', i: 'warehouse', href: '/reportes?tab=inventario', p: 'puede_ver_inventario' },
      { l: 'RR. HH. y nómina', i: 'id-card', href: '/reportes?tab=rrhh', p: ['puede_ver_nomina', 'puede_ver_honorarios'] },
    ],
  },
  pacs: {
    entradas: [
      { l: 'Estudios', i: 'monitor', items: porTab('/pacs', 'todos', [['todos', 'Todos', 'layers'], ['solicitado', 'Solicitados', 'clipboard-list'], ['en_proceso', 'En proceso', 'loader'],
        ['informado', 'Informados', 'file-check'], ['entregado', 'Entregados', 'send'], ['cancelado', 'Cancelados', 'ban']]) },
      { l: 'Por informar', i: 'file-pen-line', href: '/pacs?tab=completado' },
      { l: 'Sin asignar', i: 'inbox', href: '/pacs/sin-asignar', p: 'puede_editar_pacs' },
      { l: 'Plantillas', i: 'layout-template', href: '/pacs/plantillas', p: 'puede_editar_pacs' },
      { l: 'Configuración', i: 'settings', href: '/configuracion/servicios?s=pacs', p: 'puede_cfg_pacs' },
    ],
    accion: { l: 'Nuevo estudio', i: 'plus', href: '/pacs/nuevo', p: 'puede_crear_pacs' },
  },
  nomina: {
    entradas: [
      ...porPestana('/nomina', [['', 'Empleados', 'users-round'], ['quincenas', 'Quincenas', 'calculator']]),
      { l: 'Personal', i: 'clipboard-list', items: porPestana('/nomina', [['novedades', 'Novedades', 'clipboard-list'], ['ausencias', 'Ausencias', 'plane'],
        ['prestamos', 'Préstamos', 'hand-coins'], ['ponche', 'Ponche', 'clock']]) },
      { l: 'Honorarios', i: 'stethoscope', href: '/nomina?pestana=honorarios', p: 'puede_ver_honorarios' },
      ...porPestana('/nomina', [['declaraciones', 'Declaraciones', 'landmark'], ['reportes', 'Reportes', 'chart-column']]),
      { l: 'Configuración', i: 'settings', href: '/configuracion/nomina?s=ley', p: ['puede_ver_configuracion', 'puede_ver_nomina'] },
    ],
  },
  tareas: {
    entradas: [
      ...([['hoy', 'Para hoy', 'clock'], ['vencidas', 'Vencidas', 'triangle-alert'], ['sinhora', 'Sin hora', 'inbox'], ['completadas', 'Hechas hoy', 'circle-check']] as const)
        .map(([v, l, i]) => ({ l, i, href: `/tareas?bandeja=${v}` })),
      { l: 'Agenda', i: 'calendar-days', href: '/agenda', p: 'puede_ver_citas' },
    ],
    accion: { l: 'Nueva tarea', i: 'plus', href: '/tareas?nueva=1' },
  },
  // Módulos chicos (Carlos aprobó la maqueta: cada módulo con su menú). Gasto Express, Mis honorarios, En vivo, Conversaciones,
  // Ponchar, ARS, Notas, Empresas, Plantillas y los de una sola pantalla siguen con la barra de vecinos.
  consultorio: {
    entradas: [
      ...porTab('/consultorio', '', [['atender', 'Por atender', 'users'], ['consulta', 'En consulta', 'file-pen-line'], ['seguimiento', 'Seguimiento', 'calendar-clock'], ['finalizadas', 'Finalizadas', 'circle-check']]),
      { l: 'Sala de espera', i: 'armchair', href: '/agenda?vista=sala', p: 'puede_ver_citas' },
    ],
  },
  medicos: {
    entradas: [
      { l: 'Directorio', i: 'stethoscope', href: '/medicos?vista=directorio', p: 'puede_ver_medicos' },
      { l: 'Mi ficha', i: 'id-card', href: '/medicos' },
      { l: 'Mis honorarios', i: 'hand-coins', href: '/mis-honorarios', p: 'puede_ver_mis_honorarios' },
    ],
  },
  usuarios: {
    entradas: porTab('/gestionar-usuarios', 'usuarios', [['usuarios', 'Usuarios', 'users-round'], ['solicitudes', 'Solicitudes', 'inbox'],
      ['plantillas', 'Permisos por defecto', 'sliders-horizontal'], ['paneles', 'Paneles por perfil', 'layout-dashboard']]),
    accion: { l: 'Nuevo usuario', i: 'user-plus', href: '/gestionar-usuarios?nuevo=1' },
  },
  perfil: {
    entradas: porTab('/perfil', 'resumen', [['resumen', 'Resumen', 'layout-dashboard'], ['datos', 'Mis datos', 'user-round-pen'], ['seguridad', 'Seguridad', 'shield-check'],
      ['actividad', 'Actividad', 'activity'], ['avisos', 'Avisos', 'bell-ring']]),
  },
  evaluacion_medica: {
    entradas: [
      { l: 'Evaluaciones', i: 'heart-pulse', items: porTab('/evaluacion_medica', 'todas', [['todas', 'Todas', 'layers'], ['solicitada', 'Solicitadas', 'calendar-plus'],
        ['borrador', 'Borradores', 'file-pen-line'], ['finalizado', 'Finalizadas', 'file-check-2']]) },
      { l: 'Por vencer', i: 'calendar-clock', href: '/evaluacion_medica?tab=por_vencer' },
      { l: 'Configuración', i: 'settings', href: '/configuracion/documentos?s=evaluaciones', p: 'puede_ver_configuracion' },
    ],
    accion: { l: 'Nueva evaluación', i: 'plus', href: '/evaluacion_medica?nueva=1', p: 'puede_crear_evaluaciones' },
  },
  vademecum: {
    entradas: porVista('/vademecum', 'todos', [['todos', 'Todos', 'layers'], ['receta', 'Requieren receta', 'file-text'], ['libre', 'Venta libre', 'shopping-cart'],
      ['controlados', 'Controlados', 'shield-alert'], ['incompletos', 'Fichas incompletas', 'clipboard-pen-line'], ['inactivos', 'Desactivados', 'eye-off']]),
    accion: { l: 'Nuevo medicamento', i: 'plus', href: '/vademecum?nuevo=1', p: 'puede_gestionar_vademecum' },
  },
  item: {
    entradas: [
      ...porVista('/item', 'todos', [['todos', 'Todos', 'layers'], ['servicio', 'Servicios', 'stethoscope'], ['producto', 'Productos', 'package'],
        ['stock_bajo', 'Stock bajo', 'triangle-alert'], ['sin_precio', 'Sin precio', 'badge-dollar-sign']]),
      { l: 'Configuración', i: 'settings', href: '/configuracion/maestros?s=items', p: 'puede_ver_configuracion' },
    ],
    accion: { l: 'Nuevo ítem', i: 'plus', href: '/item/nuevo', p: 'puede_crear_items' },
  },
  facturacion: {
    entradas: [
      { l: 'Documentos', i: 'files', items: VISTAS_VENTAS.map(([v, l, i]) => ({ l, i, href: v === 'facturas' ? '/ventas' : `/ventas?vista=${v}` })) },
      { l: 'Caja', i: 'banknote', href: '/ventas/caja' },
      { l: 'Equipos', i: 'cloud-off', href: '/ventas/equipos' },
      { l: 'Clientes', i: 'user-check', href: '/contactos?vista=clientes', p: CONTACTOS },
      { l: 'Informes', i: 'chart-column', href: '/reportes?tab=comercial', p: 'puede_ver_reportes' },
      { l: 'Configuración', i: 'settings', href: '/configuracion/finanzas?s=facturacion', p: 'puede_ver_configuracion' },
    ],
    accion: { l: 'Nueva factura', i: 'plus', href: '/ventas/nueva', p: 'puede_crear_facturas' },
  },
};

type Puede = (p: string | readonly string[]) => boolean;
const deja = (puede: Puede) => (e: EnlaceMenu) => !e.p || puede(e.p);

/** El menú del módulo con solo lo que el usuario puede abrir (un grupo vacío desaparece; con uno solo, queda el enlace). */
export function menuDe(clave: string, puede: Puede): MenuPropio | null {
  const m = MENUS_PROPIOS[clave];
  if (!m) return null;
  const entradas: EntradaMenu[] = [];
  for (const e of m.entradas) {
    if (!('items' in e)) { if (deja(puede)(e)) entradas.push(e); continue; }
    const items = e.items.filter(deja(puede));
    if (items.length === 1) entradas.push(items[0]!);
    else if (items.length) entradas.push({ ...e, items });
  }
  return { entradas, accion: m.accion && deja(puede)(m.accion) ? m.accion : undefined };
}

/** ¿El enlace es la página abierta? La ruta igual y los parámetros del enlace presentes (sin parámetros: ninguno de vista). */
export function esActual(href: string, pathname: string, search: string): boolean {
  const [ruta, q = ''] = href.split('?');
  if (ruta !== pathname.replace(/(.)\/+$/, '$1')) return false;
  const actual = new URLSearchParams(search), pide = new URLSearchParams(q);
  if (!q) return !['vista', 'tab', 'chip', 'estado', 'pestana', 'bandeja'].some((k) => actual.get(k));
  return [...pide].every(([k, v]) => actual.get(k) === v);
}
