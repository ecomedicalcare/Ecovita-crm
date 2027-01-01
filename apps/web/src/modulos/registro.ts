import type { ComponentType } from 'react';
import { cargar } from './cargarPantalla';
import { estadoVista, precargar } from '@/lib/consulta';
import { AREAS_CFG, AREA_HUB, FILTROS_EMP0, PERMISOS_VER_PAPELERA, type PermisoPedido } from '@ecovita/shared';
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
  datos?: Datos;
  Pagina: ComponentType;
}
/**
 * Precarga de datos con el código del módulo descargado aparte: así el código de cada módulo no entra en la carga inicial
 * (plan de rendimiento, fase 1). El módulo suele estar ya en camino con su pantalla, así que el salto extra es mínimo.
 */
/** `prep` baja solo el código del `api` (sin pedir datos): el arranque lo empieza mientras se recupera la sesión (REN-308). */
export type Datos = (() => void) & { prep?: () => void };
const conApi = <M,>(importar: () => Promise<M>, usar: (m: M) => void): Datos =>
  Object.assign(() => void importar().then(usar).catch(() => undefined), { prep: () => void importar().catch(() => undefined) });
export const MODULOS: Modulo[] = [
  { clave: 'dashboard', ruta: '/', datos: conApi(() => import('./inicio/datos'), (d) => { const k = d.clavePanel(estadoVista('dashboard', d.FILTRO_PANEL0)); precargar(k, () => d.traerPanel(k), d.FRESCO_PANEL_MS); }), Pagina: cargar(() => import('./inicio/PaginaInicio'), 'PaginaInicio') },
  { clave: 'apps', ruta: '/apps', Pagina: cargar(() => import('./apps/PaginaApps'), 'PaginaApps') }, // vista aplicaciones (app-4)
  ...[{ k: 'configuracion', ruta: '/configuracion', P: cargar(() => import('./configuracion/PaginaCentro'), 'default') }, ...[...AREAS_CFG, AREA_HUB].map((a) => ({ k: a.k, ruta: `/configuracion/${a.clave}`, P: cargar(() => import('./configuracion/PaginaArea'), 'default') }))].map(({ k, ruta, P }) => ({ clave: k, ruta, Pagina: P,
    // cfg-nom (C4/C5): a Configuración › Nómina y personal entra también quien ve Nómina (desde su botón «Configurar»)
    permiso: k === 'cfg_nomina' ? ['puede_ver_configuracion', 'puede_ver_nomina'] as const : 'puede_ver_configuracion' as const })),
  { clave: 'conversaciones', ruta: '/comunicacion', permiso: 'puede_atender_conversaciones', datos: conApi(() => import('./conversaciones/api'), (c) => { const k = c.claveLista(estadoVista('conversaciones', c.INICIO)); precargar(k, () => c.listar(k)); }), Pagina: cargar(() => import('./comunicacion/PaginaComunicacion'), 'PaginaComunicacion') }, // eco-8b; ronda 2: un solo menú
  { clave: 'item', ruta: '/item', permiso: 'puede_ver_items', Pagina: cargar(() => import('./items/PaginaItems'), 'default') },
  { clave: 'item', ruta: '/item/masivos', permiso: 'puede_ver_items', Pagina: cargar(() => import('./items/masivos/PaginaMasivos'), 'default') },
  ...([['/item/nuevo', 'puede_crear_items'], ['/item/:id/editar', 'puede_editar_items']] as const).map(([ruta, permiso]) => ({ clave: 'item', ruta, permiso, Pagina: cargar(() => import('./items/form/PaginaFormItem'), 'default') })),
  ...([['/ventas', 'puede_ver_facturas', 'lista'], ['/ventas/caja', 'puede_ver_facturas', 'caja'], ['/ventas/equipos', 'puede_ver_facturas', 'equipos'], ['/ventas/nueva', 'puede_crear_facturas', ''], ['/ventas/:id', 'puede_ver_facturas', '']] as const).map(([ruta, permiso, m]) => ({ clave: 'facturacion', ruta, permiso, Pagina: m === 'lista' ? cargar(() => import('./ventas/PaginaVentas'), 'default') : m === 'caja' ? cargar(() => import('./ventas/caja/PaginaCaja'), 'default') : m === 'equipos' ? cargar(() => import('./ventas/equipos/PaginaEquipos'), 'default') : cargar(() => import('./ventas/doc/PaginaDoc'), 'default') })),
  { clave: 'ars', ruta: '/ars', permiso: 'puede_ver_facturas', Pagina: cargar(() => import('./seguros/PaginaArs'), 'default') }, { clave: 'ayuda', ruta: '/ayuda', Pagina: cargar(() => import('./ayuda/PaginaAyuda'), 'default') }, // fin-9a · sl-1
  // Novedades (Carlos, 29-dic-2026): cada mejora publicada; sin permiso, como la ayuda
  { clave: 'novedades', ruta: '/novedades', Pagina: cargar(() => import('./novedades/PaginaNovedades'), 'default') },
  { clave: 'papelera', ruta: '/papelera', permiso: PERMISOS_VER_PAPELERA, datos: conApi(() => import('./papelera/api'), (c) => { const k = c.claveLista(c.FILTROS0); precargar(c.CLAVE_RESUMEN, c.resumen); precargar(k, () => c.lista(k)); }), Pagina: cargar(() => import('./papelera/PaginaPapelera'), 'default') }, // pap-3
  { clave: 'contactos', ruta: '/contactos', permiso: ['puede_ver_facturas', 'puede_ver_inventario', 'puede_ver_contabilidad'] as const, datos: conApi(() => import('./contactos/api'), (c) => { const k = c.claveLista('todos', '', 1); precargar(k, () => c.lista(k)); }), Pagina: cargar(() => import('./contactos/PaginaContactos'), 'default') },
  { clave: 'contactos', ruta: '/contactos/:id/estado', permiso: ['puede_ver_facturas', 'puede_ver_contabilidad'] as const, Pagina: cargar(() => import('./contactos/EstadoCuenta'), 'default') },
  ...([['/tesoreria', 'l'], ['/tesoreria/:tipo/:id', 'c'], ['/tesoreria/conciliacion', 'k'], ['/tesoreria/conciliacion/:id', 'k']] as const).map(([ruta, m]) => ({ clave: 'tesoreria', ruta, permiso: 'puede_ver_contabilidad' as const, Pagina: m === 'l' ? cargar(() => import('./tesoreria/PaginaTesoreria'), 'default') : m === 'k' ? cargar(() => import('./tesoreria/PaginaConciliacion'), 'default') : cargar(() => import('./tesoreria/PaginaCuenta'), 'default') })),
  { clave: 'gasto_express', ruta: '/gasto-express', permiso: 'puede_usar_gasto_express', Pagina: cargar(() => import('./gastoexpress/PaginaGastoExpress'), 'default') },
  { clave: 'nomina', ruta: '/nomina', permiso: 'puede_ver_nomina', datos: conApi(() => import('./nomina/api'), (n) => { precargar(n.CLAVE_RESUMEN, n.resumen); precargar(n.CLAVE_PARAMETROS, n.parametros); }), Pagina: cargar(() => import('./nomina/PaginaNomina'), 'PaginaNomina') }, // nom-0 y nom-1
  { clave: 'contabilidad', ruta: '/contabilidad', permiso: 'puede_ver_contabilidad', Pagina: cargar(() => import('./contabilidad/PaginaContabilidad'), 'default') }, { clave: 'reportes', ruta: '/reportes', permiso: 'puede_ver_reportes', Pagina: cargar(() => import('./reportes/PaginaReportes'), 'default') }, // rep-1
  { clave: 'certificacion_ecf', ruta: '/certificacion-ecf', permiso: 'puede_cfg_contabilidad', datos: conApi(() => import('./certificacion/api'), (c) => { precargar(c.CLAVE, c.leer); }), Pagina: cargar(() => import('./certificacion/PaginaCertificacion'), 'default') },
  { clave: 'compras', ruta: '/compras', permiso: 'puede_ver_contabilidad', Pagina: cargar(() => import('./compras/PaginaCompras'), 'default') },
  { clave: 'inventario', ruta: '/inventario', permiso: 'puede_ver_inventario', datos: conApi(() => import('./inventario/api'), (i) => { precargar(i.CLAVE_OPC, i.opciones); precargar(i.CLAVE_RES, i.resumen); }), Pagina: cargar(() => import('./inventario/PaginaInventario'), 'default') },
  { clave: 'empresas', ruta: '/empresas', permiso: 'puede_ver_empresas', datos: conApi(() => import('./empresas/api'), (emp) => { precargar(emp.claveLista(FILTROS_EMP0), () => emp.listar(FILTROS_EMP0)); }), Pagina: cargar(() => import('./empresas/PaginaEmpresas'), 'PaginaEmpresas') },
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
    datos: conApi(() => import('./pacientes/api'), (pac) => {
      const f = estadoVista('pacientes', pac.FILTROS_INICIO);
      const per = estadoVista('pacientes:periodo', '12s');
      precargar(pac.claveLista(f), () => pac.listar(f));
      precargar(pac.claveStats(per), () => pac.stats(per));
    }),
    Pagina: cargar(() => import('./pacientes/PaginaPacientes'), 'PaginaPacientes'),
  },
  {
    // Formulario completo: misma clave del CRM, otra ruta
    clave: 'pacientes',
    ruta: '/pacientes/nuevo',
    permiso: 'puede_crear_pacientes',
    datos: conApi(() => import('./pacientes/api'), (pac) => { precargar(pac.CLAVE_OPCIONES, () => pac.opciones()); }),
    Pagina: cargar(() => import('./pacientes/form/PaginaFormPaciente'), 'PaginaFormPaciente'),
  },
  {
    // Ficha del paciente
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
    // Agenda: rediseñada a todo el ancho; vistas Día, Semana, Mes, Año, Lista, Por médico y Sala de espera
    clave: 'agenda',
    ruta: '/agenda',
    permiso: 'puede_ver_citas',
    datos: conApi(() => import('./agenda/api'), (ag) => { precargar(ag.CLAVE_OPCIONES, ag.opciones); precargar(ag.CLAVE_KPIS, ag.kpis); }),
    Pagina: cargar(() => import('./agenda/PaginaAgenda'), 'PaginaAgenda'),
  },
  {
    // Recetas (receta, general, reposo, dieta y tipos propios) con el mismo PDF del CRM
    clave: 'recetas',
    ruta: '/recetas',
    permiso: 'puede_ver_indicaciones',
    datos: conApi(() => import('./docmed/api'), (dm) => { precargar(dm.CLAVE_OPC, dm.opciones); }),
    Pagina: cargar(() => import('./docmed/PaginaDocs'), 'PaginaRecetas'),
  },
  {
    // Órdenes y referimientos (estudios de imagen, laboratorio e interconsultas)
    clave: 'ordenes',
    ruta: '/ordenes',
    permiso: 'puede_ver_indicaciones',
    datos: conApi(() => import('./docmed/api'), (dm) => { precargar(dm.CLAVE_OPC, dm.opciones); }),
    Pagina: cargar(() => import('./docmed/PaginaDocs'), 'PaginaOrdenes'),
  },
  {
    // Vademécum: catálogo de medicamentos con posología sugerida, uso real, importar y Excel
    clave: 'vademecum',
    ruta: '/vademecum',
    permiso: 'puede_ver_vademecum',
    datos: conApi(() => import('./vademecum/api'), (vd) => { precargar(vd.CLAVE_RES, vd.resumen); precargar(vd.CLAVE_PERM, vd.permisos); }),
    Pagina: cargar(() => import('./vademecum/PaginaVademecum'), 'PaginaVademecum'),
  },
  {
    // Certificados médicos: lista, emisión de 3 zonas, PDF igual al de mPDF, envíos, ZIP y validación por QR
    clave: 'certificados',
    ruta: '/certificados',
    permiso: 'puede_ver_certificados',
    datos: conApi(() => import('./certificados/api'), (ct) => { precargar(ct.CLAVE_OPC, ct.opciones); precargar(ct.CLAVE_PULSO, ct.pulso); }),
    Pagina: cargar(() => import('./certificados/PaginaCertificados'), 'default'),
  },
  ...([['/pacs/nuevo', 'puede_crear_pacs', () => import('./pacs/nuevo/PaginaNuevo')], ['/pacs/plantillas', 'puede_editar_pacs', () => import('./pacs/plantillas/PaginaPlantillas')],
    ['/pacs/sin-asignar', 'puede_editar_pacs', () => import('./pacs/sin-asignar/PaginaSinAsignar')],
    ['/pacs/guia-puente', 'puede_cfg_pacs', () => import('./pacs/guia/PaginaGuiaPuente')],
    ['/pacs/plantillas/frases', 'puede_editar_pacs', () => import('./pacs/plantillas/frases/PaginaFrases')],
    ['/pacs/plantillas/:pid', 'puede_editar_pacs', () => import('./pacs/plantillas/editor/PaginaEditorPlantilla')], ['/pacs/:id/informe', 'puede_ver_pacs', () => import('./pacs/informe/PaginaInforme')],
    ['/pacs/:id/mapa', 'puede_ver_pacs', () => import('./pacs/mapa/PaginaMapa')],
    ['/pacs/:id', 'puede_ver_pacs', () => import('./pacs/estudio/PaginaEstudio')]] as const).map(([ruta, permiso, imp]) => ({ clave: 'pacs', ruta, permiso, Pagina: cargar(imp as () => Promise<{ default: ComponentType }>, 'default') })),
  { clave: 'pacs', ruta: '/pacs', permiso: 'puede_ver_pacs', datos: conApi(() => import('./pacs/api'), (pacs) => { precargar(pacs.CLAVE_OPC, pacs.opciones); }), Pagina: cargar(() => import('./pacs/lista/PaginaPacs'), 'default') },
  { clave: 'evaluacion_medica', ruta: '/evaluacion_medica/nueva', permiso: 'puede_crear_evaluaciones', Pagina: cargar(() => import('./evaluaciones/form/PaginaFormEval'), 'default') }, // formulario: nueva, ver y editar
  { clave: 'evaluacion_medica', ruta: '/evaluacion_medica/:id', permiso: 'puede_ver_evaluaciones', Pagina: cargar(() => import('./evaluaciones/form/PaginaFormEval'), 'default') },
  { clave: 'evaluacion_medica', ruta: '/evaluacion_medica/:id/editar', permiso: 'puede_crear_evaluaciones', Pagina: cargar(() => import('./evaluaciones/form/PaginaFormEval'), 'default') },
  {
    // Evaluación médica: pulso, pestañas, filtros, tabla/tarjetas, papelera y la historia del paciente
    clave: 'evaluacion_medica',
    ruta: '/evaluacion_medica',
    permiso: 'puede_ver_evaluaciones',
    datos: conApi(() => import('./evaluaciones/api'), (ev) => { precargar(ev.CLAVE_OPC, ev.opciones); }),
    Pagina: cargar(() => import('./evaluaciones/PaginaEvaluaciones'), 'default'),
  },
  {
    // Detalle de un certificado (modo ver)
    clave: 'certificados',
    ruta: '/certificados/:id',
    permiso: 'puede_ver_certificados',
    Pagina: cargar(() => import('./certificados/detalle/PaginaDetalle'), 'default'),
  },
  {
    // Plantillas (Documentos médicos: indicaciones, Certificados y Médico-legales). Sin `permiso` fijo: cada pestaña revisa el suyo.
    clave: 'plantillas',
    ruta: '/plantillas',
    datos: conApi(() => import('./plantillas/api'), (pl) => { precargar(pl.CLAVE_RES, pl.resumen); }),
    Pagina: cargar(() => import('./plantillas/PaginaPlantillas'), 'default'),
  },
  {
    // Documentos médico-legales: bandeja, detalle, asistente, PDF con huella y QR, exportaciones y ZIP
    clave: 'documentos_legales',
    ruta: '/medico-legales',
    permiso: 'puede_ver_documentos_legales',
    datos: conApi(() => import('./medicolegal/api'), (ml) => { precargar(ml.CLAVE_OPC, ml.opciones); precargar(ml.claveStats('6m'), () => ml.stats(ml.claveStats('6m'))); }),
    Pagina: cargar(() => import('./medicolegal/PaginaMedicoLegales'), 'default'),
  },
  {
    // Ver y firmar: nuevo con ?paciente=&plantilla= o uno existente /medico-legales/:id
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
    // av-2 (30-dic-2026): lo de hoy en vivo (cobros, excepciones, caja, asistencia), cada bloque con su permiso de aviso
    clave: 'en_vivo',
    ruta: '/en-vivo',
    permiso: ['puede_avisos_cobros', 'puede_avisos_anulaciones', 'puede_avisos_caja', 'puede_ver_asistencia_vivo'] as const,
    Pagina: cargar(() => import('./envivo/PaginaEnVivo'), 'PaginaEnVivo'),
  },
  {
    // Tareas: calendario «Época» Año ↔ Mes ↔ Semana ↔ Día con zoom continuo y arrastre
    clave: 'tareas',
    ruta: '/tareas',
    permiso: 'puede_ver_tareas',
    Pagina: cargar(() => import('./tareas/PaginaTareas'), 'PaginaTareas'),
  },
  {
    // Historia clínica: pulso, atención de hoy y expedientes; el expediente en /historia-clinica/:id
    clave: 'historia_clinica',
    ruta: '/historia-clinica',
    permiso: 'puede_ver_historia_clinica',
    datos: conApi(() => import('./historia/api'), (hc) => {
      precargar(hc.CLAVE_OPCIONES, hc.opciones);
      precargar(hc.CLAVE_RESUMEN, hc.resumen);
      const f = estadoVista('historia', hc.FILTROS_INICIO);
      precargar(hc.claveLista(f), () => hc.listar(f));
    }),
    Pagina: cargar(() => import('./historia/PaginaHistoria'), 'PaginaHistoria'),
  },
  {
    clave: 'historia_clinica',
    ruta: '/historia-clinica/:id',
    permiso: 'puede_ver_historia_clinica',
    Pagina: cargar(() => import('./historia/expediente/PaginaExpediente'), 'PaginaExpediente'),
  },
  {
    // Médicos: directorio, o mi consultorio si mi usuario tiene perfil de médico. Sin permiso fijo: el propio
    // médico entra a lo suyo aunque no tenga puede_ver_medicos (la API decide qué puede ver).
    clave: 'medicos',
    ruta: '/medicos',
    datos: conApi(() => import('./medicos/api'), (med) => {
      precargar(med.CLAVE_OPCIONES, med.opciones);
      const f = estadoVista('medicos', med.FILTROS_DIR);
      precargar(med.claveLista(f), () => med.listar(f));
    }),
    Pagina: cargar(() => import('./medicos/PaginaMedicos'), 'PaginaMedicos'),
  },
  {
    clave: 'medicos',
    ruta: '/medicos/:id',
    Pagina: cargar(() => import('./medicos/ficha/PaginaMedico'), 'PaginaMedico'),
  },
  // pon-2b: la tableta de recepción, solo con «Kiosco de ponche» (Carlos, 16-dic-2026)
  // hon-4b (P7): el portal del médico vinculado a su usuario; solo ve lo suyo
  { clave: 'mis_honorarios', ruta: '/mis-honorarios', permiso: 'puede_ver_mis_honorarios', Pagina: cargar(() => import('./mis-honorarios/PaginaMisHonorarios'), 'PaginaMisHonorarios') },
  { clave: 'kiosco-ponche', ruta: '/kiosco-ponche', permiso: 'puede_usar_kiosco_ponche', Pagina: cargar(() => import('./ponchar/kiosco/PaginaKiosco'), 'PaginaKiosco') },
  // pon-2a: cada empleado marca su asistencia; basta la sesión (la API exige el empleado unido al usuario)
  { clave: 'ponchar', ruta: '/ponchar', datos: conApi(() => import('./ponchar/api'), (m) => { precargar(m.CLAVE_MIO, m.mio); }), Pagina: cargar(() => import('./ponchar/PaginaPonchar'), 'PaginaPonchar') },
  {
    clave: 'perfil',
    ruta: '/perfil',
    datos: conApi(() => import('./perfil/api'), (pf) => { precargar('/api/perfil', () => pf.leerPerfil()); }),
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
    datos: conApi(() => import('./usuarios/api'), (us) => {
      const f = estadoVista('usuarios', us.FILTROS_INICIO);
      precargar(us.claveLista(f), () => us.listar(f));
    }),
    Pagina: cargar(() => import('./usuarios/PaginaUsuarios'), 'PaginaUsuarios'),
  },
  {
    // Copia final de pacientes del sistema anterior (lim-1, docs/modulos/limpio.md): solo el superadmin, fuera del
    // menú; se borra después del corte (30-dic-2026).
    clave: 'migracion',
    ruta: '/migracion',
    soloSuperadmin: true,
    Pagina: cargar(() => import('./migracion/PaginaMigracion'), 'PaginaMigracion'),
  },
  {
    // Base de datos (lim-1): conexión a PostgreSQL y migraciones del esquema; solo el superadmin, fuera del menú.
    clave: 'basedatos',
    ruta: '/base-datos',
    soloSuperadmin: true,
    Pagina: cargar(() => import('./basedatos/PaginaBaseDatos'), 'PaginaBaseDatos'),
  },
  // con-2 y con-3: la bandeja del médico y su pantalla de consulta; cada uno ve solo lo suyo (lo decide la API)
  { clave: 'consultorio', ruta: '/consultorio', permiso: 'puede_ver_consultorio', Pagina: cargar(() => import('./consultorio/PaginaConsultorio'), 'PaginaConsultorio') },
  { clave: 'consultorio', ruta: '/consultorio/atender', permiso: 'puede_ver_consultorio', Pagina: cargar(() => import('./consultorio/PaginaAtender'), 'PaginaAtender') },
  { clave: 'consultorio', ruta: '/consultorio/:id', permiso: 'puede_ver_consultorio', Pagina: cargar(() => import('./consultorio/consulta/PaginaConsulta'), 'PaginaConsulta') },
  {
    clave: 'kit',
    ruta: '/kit',
    soloSuperadmin: true,
    Pagina: cargar(() => import('./kit/PaginaKit'), 'PaginaKit'),
  },
];