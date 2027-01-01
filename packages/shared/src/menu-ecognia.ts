import { AREAS_CFG } from './configuracion.js';
import { AREA_HUB } from './configuracion-hub.js';
import { MODULOS_CRM, SECCIONES_MENU } from './menu.generado.js';
import { PERMISOS_VER_PAPELERA } from './papelera.js';

/**
 * Menú de Ecognia (pedido de Carlos): parte del catálogo que se extrae del CRM PHP (menu.generado.ts, no se edita a mano)
 * y lo reorganiza con el grupo nuevo «Documentos médicos».
 * · Desaparecen el submenú «Receta Médica» y el nombre «Indicaciones médicas»: sus documentos se reparten en Recetas
 * (receta, general, reposo, dieta) y Órdenes y referimientos (imagen, laboratorio, interconsulta).
 * · Certificados y Docs. médico-legales salen de Módulos clínicos; Vademécum y Plantillas pasan a Documentos médicos.
 * · Rutas en español y sin acentos.
 */
export interface ModuloMenu {
  k: string;
  l: string;
  i: string;
  /** Ruta de Ecognia (sin «/»). null = próximamente. */
  u: string | null;
  g: string;
  p: string | readonly string[] | null;
  kw: string;
  act?: readonly string[];
  ls?: string;
  soon?: boolean;
  fase?: string;
  /** No sale en el menú ni en el buscador (solo para redirigir rutas viejas). */
  oculto?: boolean;
}
export interface SubmenuMenu { sub: string; l: string; i: string; p: string | readonly string[]; items: readonly string[] }
export interface SeccionMenu { t: string | null; ocultar?: boolean; items: readonly (string | SubmenuMenu)[] }

export const GRUPO_DOCUMENTOS = 'Documentos médicos';
const PERM_IND = 'puede_ver_indicaciones';

/** Tipos de indicaciones_medicas del CRM → ruta nueva (para las redirecciones permanentes desde /indicaciones). */
export const TIPO_INDICACION_A_RUTA: Readonly<Record<string, string>> = {
  receta: '/recetas', general: '/recetas', reposo: '/recetas', dieta: '/recetas',
  imagen: '/ordenes?pestana=estudios', laboratorio: '/ordenes?pestana=laboratorio', interconsulta: '/ordenes?pestana=referimientos',
};

const NUEVOS: ModuloMenu[] = [
  {
    // Novedades (Carlos, 29-dic-2026): cada mejora publicada; se abre desde la cuenta, la campana, la ayuda y Ctrl+K
    k: 'novedades', l: 'Novedades', i: 'sparkles', u: 'novedades', g: 'Soporte', p: null,
    kw: 'novedades mejoras cambios nuevo actualizaciones que hay de nuevo arreglos version en camino',
  },
  {
    // Vista aplicaciones (app-4, Carlos 12-dic-2026): /apps, la rejilla de íconos; en el menú, al final de Configuración
    k: 'apps', l: 'Aplicaciones', i: 'layout-grid', u: 'apps', g: 'Configuración', p: null,
    kw: 'apps aplicaciones vista iconos lanzador modulos inicio celular',
  },
  {
    // Comunicación (Carlos, 1-ene-2027): la bandeja (eco-8b), la recepcionista y los canales en un solo menú. La clave sigue siendo
    // `conversaciones`: de ella cuelgan el contador, el color, el recorrido y los favoritos de cada quien
    k: 'conversaciones', l: 'Comunicación', i: 'messages-square', u: 'comunicacion', act: ['comunicacion', 'conversaciones'], g: 'Operaciones', p: 'puede_atender_conversaciones',
    kw: 'comunicacion conversaciones canales mensajes chat whatsapp instagram messenger facebook recepcionista contestar bandeja pacientes',
  },
  {
    k: 'recetas', l: 'Recetas', i: 'pill', u: 'recetas', g: GRUPO_DOCUMENTOS, p: PERM_IND,
    kw: 'receta recetas medicamentos prescripcion indicaciones reposo dieta cuidados',
  },
  {
    k: 'ordenes', l: 'Órdenes y referimientos', i: 'clipboard-list', u: 'ordenes', g: GRUPO_DOCUMENTOS, p: PERM_IND,
    kw: 'orden ordenes estudios imagen laboratorio analisis referimiento interconsulta referencia',
  },
  {
    k: 'plantillas', l: 'Plantillas', i: 'layout-template', u: 'plantillas', g: GRUPO_DOCUMENTOS,
    p: ['puede_cfg_indicaciones', 'puede_editar_certificados', 'puede_gestionar_plantillas_doc'],
    kw: 'plantillas modelos textos receta orden certificado consentimiento',
  },
  {
    // Finanzas › Maestros (fin-3, docs/plan-finanzas.md): clientes y proveedores en un solo maestro
    k: 'contactos', l: 'Contactos', i: 'contact', u: 'contactos', g: 'Finanzas', p: ['puede_ver_facturas', 'puede_ver_inventario', 'puede_ver_contabilidad'],
    kw: 'contactos clientes proveedores rnc cedula empresas maestros',
  },
  {
    // Finanzas › Tesorería (fin-7a): cuentas de banco y cajas chicas con sus movimientos (de la Contabilidad del CRM)
    k: 'tesoreria', l: 'Tesorería', i: 'landmark', u: 'tesoreria', g: 'Finanzas', p: 'puede_ver_contabilidad',
    kw: 'tesoreria bancos cuentas caja chica movimientos depositos retiros transferencias saldos cuentas por cobrar por pagar cxc cxp conciliacion extracto tasas cambio dolar',
  },
  {
    // Finanzas › Compras (fin-7c1): facturas de proveedor, retenciones, pagos y el Formato 606
    k: 'compras', l: 'Compras', i: 'shopping-cart', u: 'compras', g: 'Finanzas', p: 'puede_ver_contabilidad',
    kw: 'compras facturas proveedor suplidor retenciones 606 dgii por pagar',
  },
  {
    // Finanzas › Certificación e-CF (fin-6, Carlos 25-nov-2026): los 12 pasos de la DGII para ser emisor electrónico
    k: 'certificacion_ecf', l: 'Certificación e-CF', i: 'badge-check', u: 'certificacion-ecf', g: 'Finanzas', p: 'puede_cfg_contabilidad',
    kw: 'certificacion e-cf ecf dgii emisor electronico facturacion electronica pasos postulacion pruebas',
  },  {
    // Nómina (nom-0, plan-nomina.md; Carlos 9-dic-2026): nómina, honorarios médicos y ponche. Módulo nuevo
    k: 'nomina', l: 'Nómina', i: 'banknote', u: 'nomina', g: 'Finanzas', p: 'puede_ver_nomina',
    kw: 'nomina empleados salarios sueldos quincena tss afp sfs isr retencion honorarios medicos ponche asistencia volantes regalia',
  },
  {
    // con-2 (Carlos, 24-dic-2026): el lugar de trabajo del médico; cada uno ve solo lo suyo
    k: 'consultorio', l: 'Consultorio', i: 'briefcase-medical', u: 'consultorio', g: 'Módulos clínicos', p: 'puede_ver_consultorio',
    kw: 'consultorio atender consulta sala espera seguimiento controles finalizar paciente medico bandeja',
  },
  {
    // hon-4b (P7, Carlos 17-dic-2026): el portal del médico vinculado a su usuario; solo ve lo suyo
    k: 'mis_honorarios', l: 'Mis honorarios', i: 'hand-coins', u: 'mis-honorarios', g: 'Módulos clínicos', p: 'puede_ver_mis_honorarios',
    kw: 'mis honorarios liquidacion pago comprobante constancia retencion medico produccion objetar conforme',
  },
];

/** Configuración (plan-configuracion.md v3): las áreas salen bajo el título «Configuración», cada una a su página. */
const AREAS_MENU: ModuloMenu[] = [...AREAS_CFG, AREA_HUB].map((a) => ({
  k: a.k, l: a.titulo, i: a.icono, u: `configuracion/${a.clave}`, g: 'Configuración', p: 'puede_ver_configuracion',
  kw: `configuracion ajustes ${a.titulo} ${a.secciones.map((x) => x.titulo).join(' ')}`.toLowerCase(),
}));

/** Cambios sobre los módulos que ya vienen del CRM. */
const CAMBIOS: Readonly<Record<string, Partial<ModuloMenu>>> = {
  certificados: { g: GRUPO_DOCUMENTOS },
  vademecum: { g: GRUPO_DOCUMENTOS },
  documentos_legales: { g: GRUPO_DOCUMENTOS, u: 'medico-legales', act: ['documentos_legales', 'documentos-legales'] },
  indicaciones: { oculto: true },
  // Carlos (30-nov-2026): no se migran. Ver logs pasa al Centro de seguridad (hoy: Configuración › Seguridad › Bitácora),
  // el Panel financiero lo cubre el Dashboard. Compatibilidad PHP se borró en lim-2
  finanzas: { oculto: true }, ver_logs: { oculto: true },
  // pap-3: se abre con la papelera general o con el permiso de cualquiera de sus pestañas
  papelera: { p: PERMISOS_VER_PAPELERA, kw: 'papelera eliminados borrados restaurar recuperar deshacer' },
  configuracion: { l: 'Centro de configuración' },
  // Ventas desde cero (fin-4, Carlos 24-nov-2026): reemplaza la Facturación del CRM, que no se migra
  // fin-8: Por cobrar y Por pagar viven en Tesorería; ya no son módulos «próximamente» aparte
  cxc: { oculto: true }, cxp: { oculto: true },
  // fin-9a: el «Sistema ARS» del CRM (próximamente) nace en Ecognia como Seguros (ARS)
  ars: { l: 'Seguros (ARS)', i: 'shield-plus', u: 'ars', p: 'puede_ver_facturas', soon: false, kw: 'seguro aseguradora ars afiliado autorizacion cobertura reclamo glosa' },
  contabilidad: { kw: 'contabilidad asientos libro diario mayor plan de cuentas catalogo balance resultados balanza periodos cierre' },
  facturacion: { l: 'Ventas y facturación', u: 'ventas', act: ['ventas', 'facturacion'], kw: 'facturas facturacion ventas cotizaciones cobros recibos ncf cliente' },
};

export const MODULOS_MENU_ECOGNIA: readonly ModuloMenu[] = [
  ...(MODULOS_CRM as unknown as readonly ModuloMenu[]).map((m) => ({ ...m, ...(CAMBIOS[m.k] ?? {}) })),
  ...NUEVOS,
  ...AREAS_MENU,
];

/** Orden de Módulos clínicos y Documentos médicos (el resto del menú queda como en el CRM). */
const CLINICOS = ['consultorio', 'pacientes', 'medicos', 'mis_honorarios', 'historia_clinica', 'evaluacion_medica', 'notas_evolucion', 'pacs', 'laboratorio', 'hospitalizacion', 'salud-ocupacional-menu'];
/** Módulos nuevos de Ecognia que van en Módulos clínicos (no vienen del CRM). */
const NUEVOS_CLINICOS = ['consultorio', 'mis_honorarios'];
const DOCUMENTOS = ['recetas', 'ordenes', 'certificados', 'documentos_legales', 'plantillas', 'vademecum'];

const clave = (it: string | SubmenuMenu) => (typeof it === 'string' ? it : it.sub);
/** Finanzas: panel → ventas → compras y gastos → tesorería → contabilidad → reportes → maestros (y ARS cuando llegue). */
const SUBS_FIN: SubmenuMenu[] = [
  { sub: 'compras-menu', l: 'Compras y gastos', i: 'shopping-cart', p: ['puede_ver_contabilidad', 'puede_usar_gasto_express'], items: ['compras', 'gasto_express'] },
  { sub: 'maestros-menu', l: 'Maestros', i: 'library', p: ['puede_ver_facturas', 'puede_ver_inventario', 'puede_ver_contabilidad', 'puede_ver_items'], items: ['contactos', 'item', 'inventario'] },
];
const FINANZAS: (string | SubmenuMenu)[] = ['facturacion', 'certificacion_ecf', SUBS_FIN[0]!, 'nomina', 'tesoreria', 'contabilidad', 'reportes', 'ars'];
/** Maestros (Carlos, 28-nov-2026): título de sección propio, con Contactos, Ítems e Inventario como sus ítems. */
const MAESTROS = SUBS_FIN[1]!.items;

export const SECCIONES_MENU_ECOGNIA: readonly SeccionMenu[] = (SECCIONES_MENU as unknown as readonly SeccionMenu[]).flatMap((s) => {
  if (s.t === 'Configuración') return [{ ...s, items: ['configuracion', ...AREAS_MENU.map((a) => a.k), ...s.items.filter((it) => clave(it) !== 'configuracion'), 'apps'] }];
  if (s.t === 'Finanzas') {
    // fin-8 (Carlos, 25-nov-2026): en el orden en que se mueve el dinero; lo que el CRM agregue después sale al final
    const dentro = new Set([...FINANZAS.map(clave), ...SUBS_FIN.flatMap((x) => x.items), 'contabilidad-menu', 'cxc', 'cxp']);
    return [{ ...s, items: [...FINANZAS, ...s.items.filter((it) => !dentro.has(clave(it)))] }, { t: 'Maestros', ocultar: s.ocultar, items: MAESTROS }];
  }
  if (s.t === 'Operaciones') return [{ ...s, items: [...s.items, 'conversaciones'] }];
  if (s.t !== 'Módulos clínicos') return [s];
  const porClave = new Map(s.items.map((it) => [clave(it), it]));
  // Lo que el CRM agregue a Módulos clínicos y no esté en la lista sigue apareciendo al final
  const otros = s.items.filter((it) => !CLINICOS.includes(clave(it)) && !['certificados', 'documentos_legales', 'receta-menu', 'indicaciones', 'vademecum'].includes(clave(it)));
  return [
    { ...s, items: [...CLINICOS.flatMap((k) => (porClave.has(k) ? [porClave.get(k)!] : NUEVOS_CLINICOS.includes(k) ? [k] : [])), ...otros] },
    { t: GRUPO_DOCUMENTOS, items: DOCUMENTOS },
  ];
});
