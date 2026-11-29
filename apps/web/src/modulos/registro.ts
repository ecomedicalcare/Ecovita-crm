import { createElement, lazy, type ComponentType } from 'react';
import { estadoVista, precargar } from '@/lib/consulta';
import * as pac from './pacientes/api';
import * as med from './medicos/api';
import * as hc from './historia/api';
import * as ag from './agenda/api';
import * as dm from './docmed/api';
import * as vd from './vademecum/api';
import * as ct from './certificados/api';
import * as ev from './evaluaciones/api';
import * as pacs from './pacs/api';
import * as ml from './medicolegal/api';
import * as pl from './plantillas/api';
import * as emp from './empresas/api';
import { AREAS_CFG, AREA_HUB, FILTROS_EMP0, type PermisoPedido } from '@ecovita/shared';
import { leerPerfil } from './perfil/api';
import { FILTROS_INICIO, claveLista, listar as listarUsuarios } from './usuarios/api';
/**
 * Registro de módulos MIGRADOS: de aquí salen las rutas (main.tsx). Migrar un módulo = crear su carpeta en
 * src/modulos/<modulo>/ y agregar UNA entrada aquí. El menú lateral NO se arma aquí: sale del catálogo del CRM
 * (includes/crm-shell.php → MODULOS_CRM / SECCIONES_MENU), con sus nombres, íconos, grupos y permisos; un módulo
 * registrado aquí deja de mostrar «todavía está en el CRM actual» y abre su pantalla.
 * Regla: `clave` = la clave del CRM y `ruta` = '/' + su slug del CRM (Dashboard = '/').
 */
export interface Modulo {
  /** Clave igual a la del CRM PHP (MAPA-CRM.md), p. ej. 'pacientes'. */
  clave: string;
  ruta: string;
  permiso?: PermisoPedido | readonly PermisoPedido[];
  /** Solo para superadmin (herramientas internas como la muestra del kit, que no está en el menú: se abre en /kit). */
  soloSuperadmin?: boolean;
  /** Trae por adelantado los datos de la pantalla (al pasar el cursor, enfocar o tocar un enlace que lleva a ella). */
  datos?: () => void;
  Pagina: ComponentType;
}
/**
 * Cada pantalla va en su propio archivo (la web inicial sigue siendo liviana), pero NO se descarga al abrirla:
 * precargarModulos() las baja todas una sola vez, en segundo plano, apenas se entra al sistema. Así cada módulo
 * abre al instante, sin «Cargando…».
 */
const importadores: (() => Promise<unknown>)[] = [];
const cargar = <T extends Record<string, ComponentType>>(importar: () => Promise<T>, nombre: keyof T): ComponentType => {
  let lista: ComponentType | null = null;
  const traer = () => importar().then((m) => (lista = m[nombre] as ComponentType));
  importadores.push(traer);
  const Perezosa = lazy(() => traer().then((c) => ({ default: c })));
  // Ya descargada (precarga): se dibuja directo, sin pasar por el esqueleto ni un cuadro en blanco
  return function Pagina() {
    return createElement(lista ?? Perezosa);
  };
};
let precargado = false;
/** Descarga todas las pantallas registradas (una vez por sesión del navegador). */
export function precargarModulos() {
  if (precargado) return;
  precargado = true;
  const bajar = () => importadores.forEach((imp) => void imp().catch(() => undefined));
  const ric = (window as Window & { requestIdleCallback?: (fn: () => void) => number }).requestIdleCallback;
  if (ric) ric(bajar);
  else window.setTimeout(bajar, 200);
}
export const MODULOS: Modulo[] = [
  { clave: 'dashboard', ruta: '/', Pagina: cargar(() => import('./inicio/PaginaInicio'), 'PaginaInicio') },
  ...[{ k: 'configuracion', ruta: '/configuracion', P: cargar(() => import('./configuracion/PaginaCentro'), 'default') }, ...[...AREAS_CFG, AREA_HUB].map((a) => ({ k: a.k, ruta: `/configuracion/${a.clave}`, P: cargar(() => import('./configuracion/PaginaArea'), 'default') }))].map(({ k, ruta, P }) => ({ clave: k, ruta, permiso: 'puede_ver_configuracion' as const, Pagina: P })),
  { clave: 'item', ruta: '/item', permiso: 'puede_ver_items', Pagina: cargar(() => import('./items/PaginaItems'), 'default') },
  { clave: 'item', ruta: '/item/masivos', permiso: 'puede_ver_items', Pagina: cargar(() => import('./items/masivos/PaginaMasivos'), 'default') },
  ...([['/item/nuevo', 'puede_crear_items'], ['/item/:id/editar', 'puede_editar_items']] as const).map(([ruta, permiso]) => ({ clave: 'item', ruta, permiso, Pagina: cargar(() => import('./items/form/PaginaFormItem'), 'default') })),
  ...([['/ventas', 'puede_ver_facturas', 'lista'], ['/ventas/caja', 'puede_ver_facturas', 'caja'], ['/ventas/equipos', 'puede_ver_facturas', 'equipos'], ['/ventas/nueva', 'puede_crear_facturas', ''], ['/ventas/:id', 'puede_ver_facturas', '']] as const).map(([ruta, permiso, m]) => ({ clave: 'facturacion', ruta, permiso, Pagina: m === 'lista' ? cargar(() => import('./ventas/PaginaVentas'), 'default') : m === 'caja' ? cargar(() => import('./ventas/caja/PaginaCaja'), 'default') : m === 'equipos' ? cargar(() => import('./ventas/equipos/PaginaEquipos'), 'default') : cargar(() => import('./ventas/doc/PaginaDoc'), 'default') })),
  { clave: 'ars', ruta: '/ars', permiso: 'puede_ver_facturas', Pagina: cargar(() => import('./seguros/PaginaArs'), 'default') }, { clave: 'ayuda', ruta: '/ayuda', Pagina: cargar(() => import('./ayuda/PaginaAyuda'), 'default') }, // fin-9a · sl-1 (ayuda.php)
  { clave: 'contactos', ruta: '/contactos', permiso: ['puede_ver_facturas', 'puede_ver_inventario', 'puede_ver_contabilidad'] as const, Pagina: cargar(() => import('./contactos/PaginaContactos'), 'default') },
  { clave: 'contactos', ruta: '/contactos/:id/estado', permiso: ['puede_ver_facturas', 'puede_ver_contabilidad'] as const, Pagina: cargar(() => import('./contactos/EstadoCuenta'), 'default') },
  ...([['/tesoreria', 'l'], ['/tesoreria/:tipo/:id', 'c'], ['/tesoreria/conciliacion', 'k'], ['/tesoreria/conciliacion/:id', 'k']] as const).map(([ruta, m]) => ({ clave: 'tesoreria', ruta, permiso: 'puede_ver_contabilidad' as const, Pagina: m === 'l' ? cargar(() => import('./tesoreria/PaginaTesoreria'), 'default') : m === 'k' ? cargar(() => import('./tesoreria/PaginaConciliacion'), 'default') : cargar(() => import('./tesoreria/PaginaCuenta'), 'default') })),
  { clave: 'gasto_express', ruta: '/gasto-express', permiso: 'puede_usar_gasto_express', Pagina: cargar(() => import('./gastoexpress/PaginaGastoExpress'), 'default') },
  { clave: 'contabilidad', ruta: '/contabilidad', permiso: 'puede_ver_contabilidad', Pagina: cargar(() => import('./contabilidad/PaginaContabilidad'), 'default') }, { clave: 'reportes', ruta: '/reportes', permiso: 'puede_ver_reportes', Pagina: cargar(() => import('./reportes/PaginaReportes'), 'default') }, // rep-1
  { clave: 'certificacion_ecf', ruta: '/certificacion-ecf', permiso: 'puede_cfg_contabilidad', Pagina: cargar(() => import('./certificacion/PaginaCertificacion'), 'default') },
  { clave: 'compras', ruta: '/compras', permiso: 'puede_ver_contabilidad', Pagina: cargar(() => import('./compras/PaginaCompras'), 'default') },
  { clave: 'inventario', ruta: '/inventario', permiso: 'puede_ver_inventario', Pagina: cargar(() => import('./inventario/PaginaInventario'), 'default') },
  { clave: 'empresas', ruta: '/empresas', permiso: 'puede_ver_empresas', datos: () => precargar(emp.claveLista(FILTROS_EMP0), () => emp.listar(FILTROS_EMP0)), Pagina: cargar(() => import('./empresas/PaginaEmpresas'), 'PaginaEmpresas') },
  { clave: 'empresas', ruta: '/empresas/:id', permiso: 'puede_ver_empresas', Pagina: cargar(() => import('./empresas/ficha/PaginaFichaEmp'), 'PaginaFichaEmp') },
  { clave: 'notas_evolucion', ruta: '/notas-evolucion', permiso: 'puede_ver_evaluaciones', Pagina: cargar(() => import('./notas/PaginaNotas'), 'default') },
  { clave: 'notas_evolucion', ruta: '/notas-evolucion/nueva', permiso: 'puede_crear_evaluaciones', Pagina: cargar(() => import('./notas/nota/PaginaNota'), 'default') },
  { clave: 'notas_evolucion', ruta: '/notas-evolucion/:id', permiso: 'puede_ver_evaluaciones', Pagina: cargar(() => import('./notas/nota/PaginaNota'), 'default') },
  { clave: 'notas_evolucion', ruta: '/notas-evolucion/:origen/:id', permiso: 'puede_ver_evaluaciones', Pagina: cargar(() => import('./notas/episodio/PaginaEpisodio'), 'default') },
  { clave: 'reporte_salud', ruta: '/reporte-salud', permiso: 'puede_ver_reporte_salud', Pagina: cargar(() => import('./reporte-salud/PaginaReporteSalud'), 'default') },
  {
    clave: 'pacientes',
    ruta: '/pacientes',
    permiso: 'puede_ver_pacientes',
    datos: () => {
      const f = estadoVista('pacientes', pac.FILTROS_INICIO);
      const per = estadoVista('pacientes:periodo', '12s');
      precargar(pac.claveLista(f), () => pac.listar(f));
      precargar(pac.claveStats(per), () => pac.stats(per));
    },
    Pagina: cargar(() => import('./pacientes/PaginaPacientes'), 'PaginaPacientes'),
  },
  {
    // Formulario completo (pacientes.php?modo=nuevo|editar): misma clave del CRM, otra ruta
    clave: 'pacientes',
    ruta: '/pacientes/nuevo',
    permiso: 'puede_crear_pacientes',
    datos: () => precargar(pac.CLAVE_OPCIONES, () => pac.opciones()),
    Pagina: cargar(() => import('./pacientes/form/PaginaFormPaciente'), 'PaginaFormPaciente'),
  },
  {
    // Ficha del paciente (pacientes.php?modo=ver)
    clave: 'pacientes',
    ruta: '/pacientes/:id',
    permiso: 'puede_ver_pacientes',
    Pagina: cargar(() => import('./pacientes/ficha/PaginaFicha'), 'PaginaFicha'),
  },
  {
    clave: 'pacientes',
    ruta: '/pacientes/:id/editar',
    permiso: 'puede_editar_pacientes',
    Pagina: cargar(() => import('./pacientes/form/PaginaFormPaciente'), 'PaginaFormPaciente'),
  },
  {
    // Agenda (agenda.php): rediseñada a todo el ancho; vistas Día, Semana, Mes, Año, Lista, Por médico y Sala de espera
    clave: 'agenda',
    ruta: '/agenda',
    permiso: 'puede_ver_citas',
    datos: () => { precargar(ag.CLAVE_OPCIONES, ag.opciones); precargar(ag.CLAVE_KPIS, ag.kpis); },
    Pagina: cargar(() => import('./agenda/PaginaAgenda'), 'PaginaAgenda'),
  },
  {
    // Recetas (indicaciones.php · receta, general, reposo, dieta y tipos propios) con el mismo PDF del CRM
    clave: 'recetas',
    ruta: '/recetas',
    permiso: 'puede_ver_indicaciones',
    datos: () => precargar(dm.CLAVE_OPC, dm.opciones),
    Pagina: cargar(() => import('./docmed/PaginaDocs'), 'PaginaRecetas'),
  },
  {
    // Órdenes y referimientos (indicaciones.php · estudios de imagen, laboratorio e interconsultas)
    clave: 'ordenes',
    ruta: '/ordenes',
    permiso: 'puede_ver_indicaciones',
    datos: () => precargar(dm.CLAVE_OPC, dm.opciones),
    Pagina: cargar(() => import('./docmed/PaginaDocs'), 'PaginaOrdenes'),
  },
  {
    // Vademécum (vademecum.php): catálogo de medicamentos con posología sugerida, uso real, importar y Excel
    clave: 'vademecum',
    ruta: '/vademecum',
    permiso: 'puede_ver_vademecum',
    datos: () => { precargar(vd.CLAVE_RES, vd.resumen); precargar(vd.CLAVE_PERM, vd.permisos); },
    Pagina: cargar(() => import('./vademecum/PaginaVademecum'), 'PaginaVademecum'),
  },
  {
    // Certificados médicos (certificados.php): lista, emisión de 3 zonas, PDF igual al de mPDF, envíos, ZIP y validación por QR
    clave: 'certificados',
    ruta: '/certificados',
    permiso: 'puede_ver_certificados',
    datos: () => { precargar(ct.CLAVE_OPC, ct.opciones); precargar(ct.CLAVE_PULSO, ct.pulso); },
    Pagina: cargar(() => import('./certificados/PaginaCertificados'), 'default'),
  },
  ...([['/pacs/nuevo', 'puede_crear_pacs', () => import('./pacs/nuevo/PaginaNuevo')], ['/pacs/plantillas', 'puede_editar_pacs', () => import('./pacs/plantillas/PaginaPlantillas')],
    ['/pacs/plantillas/:pid', 'puede_editar_pacs', () => import('./pacs/plantillas/editor/PaginaEditorPlantilla')], ['/pacs/:id/informe', 'puede_ver_pacs', () => import('./pacs/informe/PaginaInforme')],
    ['/pacs/:id', 'puede_ver_pacs', () => import('./pacs/estudio/PaginaEstudio')]] as const).map(([ruta, permiso, imp]) => ({ clave: 'pacs', ruta, permiso, Pagina: cargar(imp as () => Promise<{ default: ComponentType }>, 'default') })),
  { clave: 'pacs', ruta: '/pacs', permiso: 'puede_ver_pacs', datos: () => precargar(pacs.CLAVE_OPC, pacs.opciones), Pagina: cargar(() => import('./pacs/lista/PaginaPacs'), 'default') },
  { clave: 'evaluacion_medica', ruta: '/evaluacion_medica/nueva', permiso: 'puede_crear_evaluaciones', Pagina: cargar(() => import('./evaluaciones/form/PaginaFormEval'), 'default') }, // formulario (evaluacion-medica.php): nueva, ver y editar
  { clave: 'evaluacion_medica', ruta: '/evaluacion_medica/:id', permiso: 'puede_ver_evaluaciones', Pagina: cargar(() => import('./evaluaciones/form/PaginaFormEval'), 'default') },
  { clave: 'evaluacion_medica', ruta: '/evaluacion_medica/:id/editar', permiso: 'puede_crear_evaluaciones', Pagina: cargar(() => import('./evaluaciones/form/PaginaFormEval'), 'default') },
  {
    // Evaluación médica (evaluacion_medica.php): pulso, pestañas, filtros, tabla/tarjetas, papelera y la historia del paciente
    clave: 'evaluacion_medica',
    ruta: '/evaluacion_medica',
    permiso: 'puede_ver_evaluaciones',
    datos: () => precargar(ev.CLAVE_OPC, ev.opciones),
    Pagina: cargar(() => import('./evaluaciones/PaginaEvaluaciones'), 'default'),
  },
  {
    // Plantillas de texto por tipo e idioma (certificados-plantillas-admin.php)
    clave: 'certificados',
    ruta: '/certificados/plantillas',
    permiso: 'puede_editar_certificados',
    Pagina: cargar(() => import('./certificados/plantillas/PaginaPlantillas'), 'default'),
  },
  {
    // Detalle de un certificado (certificados.php · modo ver)
    clave: 'certificados',
    ruta: '/certificados/:id',
    permiso: 'puede_ver_certificados',
    Pagina: cargar(() => import('./certificados/detalle/PaginaDetalle'), 'default'),
  },
  {
    // Plantillas (Documentos médicos: indicaciones, Certificados y Médico-legales). Sin `permiso` fijo: cada pestaña revisa el suyo.
    clave: 'plantillas',
    ruta: '/plantillas',
    datos: () => precargar(pl.CLAVE_RES, pl.resumen),
    Pagina: cargar(() => import('./plantillas/PaginaPlantillas'), 'default'),
  },
  {
    // Documentos médico-legales (documentos_legales.php): bandeja, detalle, asistente, PDF con huella y QR, exportaciones y ZIP
    clave: 'documentos_legales',
    ruta: '/medico-legales',
    permiso: 'puede_ver_documentos_legales',
    datos: () => { precargar(ml.CLAVE_OPC, ml.opciones); precargar(ml.claveStats('6m'), () => ml.stats(ml.claveStats('6m'))); },
    Pagina: cargar(() => import('./medicolegal/PaginaMedicoLegales'), 'default'),
  },
  {
    // Plantillas de documentos legales (documentos_legales_plantillas.php)
    clave: 'documentos_legales',
    ruta: '/medico-legales/plantillas',
    permiso: 'puede_gestionar_plantillas_doc',
    Pagina: cargar(() => import('./medicolegal/plantillas/PaginaPlantillasDl'), 'default'),
  },
  {
    // Ver y firmar (consentimiento_informado.php): nuevo con ?paciente=&plantilla= o uno existente /medico-legales/:id
    clave: 'documentos_legales',
    ruta: '/medico-legales/firmar',
    permiso: 'puede_crear_documentos_legales',
    Pagina: cargar(() => import('./medicolegal/firma/PaginaFirma'), 'default'),
  },
  {
    clave: 'documentos_legales',
    ruta: '/medico-legales/:id',
    permiso: 'puede_ver_documentos_legales',
    Pagina: cargar(() => import('./medicolegal/firma/PaginaFirma'), 'default'),
  },
  {
    // Tareas (tareas.php): calendario «Época» Año ↔ Mes ↔ Semana ↔ Día con zoom continuo y arrastre
    clave: 'tareas',
    ruta: '/tareas',
    permiso: 'puede_ver_tareas',
    Pagina: cargar(() => import('./tareas/PaginaTareas'), 'PaginaTareas'),
  },
  {
    // Historia clínica (historia-clinica.php): pulso, atención de hoy y expedientes; el expediente en /historia-clinica/:id
    clave: 'historia_clinica',
    ruta: '/historia-clinica',
    permiso: 'puede_ver_historia_clinica',
    datos: () => {
      precargar(hc.CLAVE_OPCIONES, hc.opciones);
      precargar(hc.CLAVE_RESUMEN, hc.resumen);
      const f = estadoVista('historia', hc.FILTROS_INICIO);
      precargar(hc.claveLista(f), () => hc.listar(f));
    },
    Pagina: cargar(() => import('./historia/PaginaHistoria'), 'PaginaHistoria'),
  },
  {
    clave: 'historia_clinica',
    ruta: '/historia-clinica/:id',
    permiso: 'puede_ver_historia_clinica',
    Pagina: cargar(() => import('./historia/expediente/PaginaExpediente'), 'PaginaExpediente'),
  },
  {
    // Médicos (medicos.php): directorio, o mi consultorio si mi usuario tiene perfil de médico. Sin permiso fijo: el propio
    // médico entra a lo suyo aunque no tenga puede_ver_medicos (la API decide qué puede ver).
    clave: 'medicos',
    ruta: '/medicos',
    datos: () => {
      precargar(med.CLAVE_OPCIONES, med.opciones);
      const f = estadoVista('medicos', med.FILTROS_DIR);
      precargar(med.claveLista(f), () => med.listar(f));
    },
    Pagina: cargar(() => import('./medicos/PaginaMedicos'), 'PaginaMedicos'),
  },
  {
    clave: 'medicos',
    ruta: '/medicos/:id',
    Pagina: cargar(() => import('./medicos/ficha/PaginaMedico'), 'PaginaMedico'),
  },
  {
    clave: 'perfil',
    ruta: '/perfil',
    datos: () => precargar('/api/perfil', () => leerPerfil()),
    Pagina: cargar(() => import('./perfil/PaginaPerfil'), 'PaginaPerfil'),
  },
  {
    clave: 'perfil-usuario',
    ruta: '/perfil/:id',
    soloSuperadmin: true,
    Pagina: cargar(() => import('./perfil/admin/PaginaUsuario'), 'PaginaUsuario'),
  },
  {
    clave: 'usuarios',
    ruta: '/gestionar-usuarios',
    soloSuperadmin: true,
    datos: () => {
      const f = estadoVista('usuarios', FILTROS_INICIO);
      precargar(claveLista(f), () => listarUsuarios(f));
    },
    Pagina: cargar(() => import('./usuarios/PaginaUsuarios'), 'PaginaUsuarios'),
  },
  {
    // Migración a PostgreSQL (docs/postgres/plan.md): solo el superadmin; no está en el menú (se abre en /migracion).
    clave: 'migracion',
    ruta: '/migracion',
    soloSuperadmin: true,
    Pagina: cargar(() => import('./migracion/PaginaMigracion'), 'PaginaMigracion'),
  },
  {
    clave: 'kit',
    ruta: '/kit',
    soloSuperadmin: true,
    Pagina: cargar(() => import('./kit/PaginaKit'), 'PaginaKit'),
  },
];