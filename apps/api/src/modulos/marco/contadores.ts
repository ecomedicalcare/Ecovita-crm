import { QueryTypes } from 'sequelize';
import { CLAVES_CONTADORES, type ContadoresMenu } from '@ecovita/shared';
import { sequelize } from '@/lib/db';

/**
 * Contadores del menú lateral = obtenerContadoresSidebar() de includes/sidebar.php: mismas consultas, mismas claves,
 * 0 si una tabla o columna no existe y caché de 5 minutos. Los generales se comparten entre usuarios; las tareas
 * («tuyas») se calculan por usuario.
 */
const TTL_MS = 5 * 60 * 1000;
let cacheGeneral: { datos: Omit<ContadoresMenu, 'tareas_hoy' | 'tareas_vencidas'>; hasta: number } | null = null;
const cacheTareas = new Map<number, { hoy: number; vencidas: number; hasta: number }>();

const CONSULTAS: Partial<Record<keyof ContadoresMenu, string>> = {
  citas_pendientes_hoy: "SELECT COUNT(*) AS n FROM citas WHERE DATE(fecha) = CURDATE() AND estado = 'pendiente'",
  pacientes_nuevos: 'SELECT COUNT(*) AS n FROM pacientes WHERE activo = 1 AND created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)',
  medicos_activos: 'SELECT COUNT(*) AS n FROM medicos WHERE activo = 1',
  cert_semana: 'SELECT COUNT(*) AS n FROM certificados_medicos WHERE fecha_emision >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)',
  ind_hoy: 'SELECT COUNT(*) AS n FROM indicaciones_medicas WHERE DATE(fecha_emision) = CURDATE()',
  // Documentos médicos (menú de Ecognia): recetas = receta, general, reposo, dieta y tipos propios; órdenes = imagen, laboratorio, interconsulta
  rec_hoy: "SELECT COUNT(*) AS n FROM indicaciones_medicas WHERE DATE(fecha_emision) = CURDATE() AND COALESCE(tipo,'receta') NOT IN ('imagen','laboratorio','interconsulta')",
  ord_hoy: "SELECT COUNT(*) AS n FROM indicaciones_medicas WHERE DATE(fecha_emision) = CURDATE() AND tipo IN ('imagen','laboratorio','interconsulta')",
  vad_total: 'SELECT COUNT(*) AS n FROM vademecum_medicamentos WHERE activo = 1',
  hc_semana: 'SELECT COUNT(*) AS n FROM historia_clinica WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)',
  facturas_hoy: "SELECT COUNT(*) AS n FROM facturas WHERE DATE(created_at) = CURDATE() AND estado NOT IN ('anulada','borrador')",
  pacs_sin_informe:
    "SELECT COUNT(*) AS n FROM pacs_estudios pe WHERE pe.estado='completado' AND pe.deleted_at IS NULL AND NOT EXISTS( SELECT 1 FROM pacs_informes pi WHERE pi.estudio_id=pe.id AND pi.estado_informe='final')",
  pacs_urgentes: "SELECT COUNT(*) AS n FROM pacs_estudios WHERE urgente=1 AND estado NOT IN('entregado','cancelado') AND deleted_at IS NULL",
  inv_agotados: "SELECT COUNT(*) AS n FROM inventario_articulos WHERE deleted_at IS NULL AND estatus='activo' AND stock_actual = 0",
  inv_criticos:
    "SELECT COUNT(*) AS n FROM inventario_articulos WHERE deleted_at IS NULL AND estatus='activo' AND stock_actual > 0 AND stock_actual <= stock_minimo",
  inv_total: "SELECT COUNT(*) AS n FROM inventario_articulos WHERE deleted_at IS NULL AND estatus='activo'",
  eval_hoy: 'SELECT COUNT(*) AS n FROM evaluaciones_medicas WHERE DATE(created_at) = CURDATE()',
  docs_legales_hoy: "SELECT COUNT(*) AS n FROM legal_documents_signed WHERE DATE(created_at) = CURDATE() AND estado='firmado'",
  notas_evol_hoy: 'SELECT COUNT(*) AS n FROM notas_evolucion WHERE DATE(created_at) = CURDATE() AND deleted_at IS NULL',
  gastos_pendientes: "SELECT COUNT(*) AS n FROM contab_gastos WHERE estatus = 'activo' AND deleted_at IS NULL AND estado = 'pendiente'",
};

/** Citas completadas hoy sin cobrar: con la columna pagado_at (Ronda 16) y, si no existe, la consulta de respaldo. */
const SIN_COBRAR = [
  "SELECT COUNT(*) AS n FROM citas WHERE DATE(fecha) = CURDATE() AND estado = 'completada' AND costo_final > 0 AND pagado_at IS NULL AND asiento_id IS NULL AND metodo_pago_id IS NULL",
  "SELECT COUNT(*) AS n FROM citas WHERE DATE(fecha) = CURDATE() AND estado = 'completada' AND costo_final > 0 AND asiento_id IS NULL AND metodo_pago_id IS NULL",
];

const PAPELERAS = ['papelera_citas', 'papelera_pacientes', 'papelera_medicos', 'papelera_usuarios', 'papelera_certificados', 'papelera_recetas', 'papelera_indicaciones', 'papelera_logs'];
const PAPELERA_EXTRA = ['SELECT COUNT(*) AS n FROM pacs_estudios WHERE deleted_at IS NOT NULL', 'SELECT COUNT(*) AS n FROM notas_evolucion WHERE deleted_at IS NOT NULL'];

/** Un COUNT(*) o null si la tabla/columna no existe (en el CRM el error se ignora y queda en 0). */
async function contar(sql: string, replacements?: Record<string, unknown>): Promise<number | null> {
  try {
    const [fila] = await sequelize().query<{ n: number | string }>(sql, { type: QueryTypes.SELECT, replacements });
    return Number(fila?.n ?? 0);
  } catch {
    return null;
  }
}

async function generales() {
  if (cacheGeneral && cacheGeneral.hasta > Date.now()) return cacheGeneral.datos;
  const datos = Object.fromEntries(CLAVES_CONTADORES.map((k) => [k, 0])) as ContadoresMenu;

  await Promise.all(
    Object.entries(CONSULTAS).map(async ([clave, sql]) => {
      datos[clave as keyof ContadoresMenu] = (await contar(sql)) ?? 0;
    }),
  );
  for (const sql of SIN_COBRAR) {
    const n = await contar(sql);
    if (n !== null) {
      datos.citas_sin_cobrar_hoy = n;
      break;
    }
  }

  // Papelera unificada: suma de todos los módulos (solo las tablas que existan)
  const existentes = await sequelize()
    .query<{ t: string }>('SELECT table_name AS t FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name IN (:tablas)', {
      type: QueryTypes.SELECT,
      replacements: { tablas: PAPELERAS },
    })
    .catch(() => []);
  const sumas = await Promise.all([
    ...existentes.map(({ t }) => contar(`SELECT COUNT(*) AS n FROM \`${t.replace(/`/g, '')}\``)),
    ...PAPELERA_EXTRA.map((sql) => contar(sql)),
  ]);
  datos.papelera_total = sumas.reduce<number>((s, n) => s + (n ?? 0), 0);

  const { tareas_hoy: _h, tareas_vencidas: _v, ...resto } = datos;
  cacheGeneral = { datos: resto, hasta: Date.now() + TTL_MS };
  return resto;
}

/** Tareas a cargo del usuario: pendientes de hoy y vencidas (mismo criterio que la vista «cargo» de la Agenda). */
async function tareas(usuarioId: number) {
  const c = cacheTareas.get(usuarioId);
  if (c && c.hasta > Date.now()) return c;
  let hoy = 0;
  let vencidas = 0;
  try {
    const [f] = await sequelize().query<{ hoy: string | number; vencidas: string | number }>(
      `SELECT COALESCE(SUM(fecha = CURDATE()), 0) AS hoy, COALESCE(SUM(fecha < CURDATE()), 0) AS vencidas FROM agenda_tareas
        WHERE deleted_at IS NULL AND completada = 0 AND fecha <= CURDATE()
          AND (asignado_a = :u OR (asignado_a IS NULL AND (creado_por = :u OR compartida = 1)))`,
      { type: QueryTypes.SELECT, replacements: { u: usuarioId } },
    );
    hoy = Number(f?.hoy ?? 0);
    vencidas = Number(f?.vencidas ?? 0);
  } catch {
    /* sin tabla de tareas: queda en 0 */
  }
  const r = { hoy, vencidas, hasta: Date.now() + TTL_MS };
  cacheTareas.set(usuarioId, r);
  return r;
}

export async function contadoresMenu(usuarioId: number): Promise<ContadoresMenu> {
  const [g, t] = await Promise.all([generales(), tareas(usuarioId)]);
  return { ...g, tareas_hoy: t.hoy, tareas_vencidas: t.vencidas };
}
