import { CLAVES_CONTADORES, MINUTOS_CRITICO, type AccessClaims, type ContadoresMenu } from '@ecovita/shared';
import { num, uno } from '@/lib/pg';
import { tiposVisibles, unionTipos } from '../papelera/comun';

/**
 * Contadores del menú lateral = obtenerContadoresSidebar de includes/sidebar.php, sobre PostgreSQL: mismas claves,
 * 0 si una consulta falla y caché de 5 minutos. Los generales se comparten entre usuarios; las tareas
 * («tuyas») se calculan por usuario.
 */
const TTL_MS = 5 * 60 * 1000;
let cacheGeneral: { datos: Omit<ContadoresMenu, 'tareas_hoy' | 'tareas_vencidas'>; hasta: number } | null = null;
/** Papelera (pap-3): cada quien cuenta solo las pestañas que ve; quienes ven las mismas comparten el número. */
const cachePapelera = new Map<string, { n: number; hasta: number }>();
const cacheTareas = new Map<number, { hoy: number; vencidas: number; hasta: number }>();

const CONSULTAS: Partial<Record<keyof ContadoresMenu, string>> = {
  citas_pendientes_hoy: "SELECT count(*) FROM agenda.citas WHERE fecha::date = current_date AND estado = 'pendiente' AND deleted_at IS NULL",
  pacientes_nuevos: "SELECT count(*) FROM clinico.pacientes WHERE activo AND deleted_at IS NULL AND creado_en >= now() - interval '7 days'",
  medicos_activos: 'SELECT count(*) FROM clinico.medicos WHERE activo AND deleted_at IS NULL',
  cert_semana: "SELECT count(*) FROM documentos.certificados WHERE fecha_emision >= current_date - 7 AND deleted_at IS NULL",
  ind_hoy: 'SELECT count(*) FROM documentos.indicaciones WHERE fecha_emision::date = current_date AND deleted_at IS NULL',
  // Documentos médicos (menú de Ecognia): recetas = receta, general, reposo, dieta y tipos propios; órdenes = imagen, laboratorio, interconsulta
  rec_hoy: "SELECT count(*) FROM documentos.indicaciones WHERE fecha_emision::date = current_date AND deleted_at IS NULL AND coalesce(tipo,'receta') NOT IN ('imagen','laboratorio','interconsulta')",
  ord_hoy: "SELECT count(*) FROM documentos.indicaciones WHERE fecha_emision::date = current_date AND deleted_at IS NULL AND tipo IN ('imagen','laboratorio','interconsulta')",
  // El CRM contaba una tabla que no existe (vademecum_medicamentos) y siempre daba 0: aquí, el vademécum real
  vad_total: 'SELECT count(*) FROM documentos.vademecum WHERE activo AND deleted_at IS NULL',
  hc_semana: "SELECT count(*) FROM clinico.historias_clinicas WHERE creado_en >= now() - interval '7 days' AND deleted_at IS NULL",
  facturas_hoy: "SELECT count(*) FROM ventas.documentos WHERE tipo = 'factura' AND emitida_en::date = current_date AND estado NOT IN ('anulada','borrador') AND deleted_at IS NULL",
  pacs_sin_informe:
    "SELECT count(*) FROM pacs.estudios pe WHERE pe.estado = 'completado' AND pe.deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM pacs.informes pi WHERE pi.estudio_id = pe.id AND pi.estado_informe = 'final')",
  pacs_urgentes: "SELECT count(*) FROM pacs.estudios WHERE urgente AND estado NOT IN ('entregado','cancelado') AND deleted_at IS NULL",
  // pacs-m2 · F1: hallazgos críticos firmados sin aviso registrado (y los que pasaron de MINUTOS_CRITICO)
  pacs_criticos: 'SELECT count(*) FROM pacs.criticos WHERE avisado_en IS NULL AND deleted_at IS NULL',
  pacs_criticos_vencidos: `SELECT count(*) FROM pacs.criticos WHERE avisado_en IS NULL AND deleted_at IS NULL AND marcado_en < now() - make_interval(mins => ${MINUTOS_CRITICO})`,
  inv_agotados: "SELECT count(*) FROM inventario.articulos WHERE deleted_at IS NULL AND estatus = 'activo' AND stock_actual = 0",
  inv_criticos: "SELECT count(*) FROM inventario.articulos WHERE deleted_at IS NULL AND estatus = 'activo' AND stock_actual > 0 AND stock_actual <= stock_minimo",
  inv_total: "SELECT count(*) FROM inventario.articulos WHERE deleted_at IS NULL AND estatus = 'activo'",
  eval_hoy: 'SELECT count(*) FROM clinico.evaluaciones WHERE creado_en::date = current_date AND deleted_at IS NULL',
  docs_legales_hoy: "SELECT count(*) FROM documentos.medico_legales WHERE creado_en::date = current_date AND estado = 'firmado' AND deleted_at IS NULL",
  notas_evol_hoy: 'SELECT count(*) FROM clinico.notas_evolucion WHERE creado_en::date = current_date AND deleted_at IS NULL',
  gastos_pendientes: "SELECT count(*) FROM contabilidad.gastos WHERE estatus = 'activo' AND deleted_at IS NULL AND estado = 'pendiente'",
  // eco-8b: esperan que les conteste alguien de la clínica
  conversaciones_pendientes: 'SELECT count(*) FROM sistema.conversaciones WHERE pendiente',
  citas_sin_cobrar_hoy:
    "SELECT count(*) FROM agenda.citas WHERE fecha::date = current_date AND estado = 'completada' AND costo_final > 0 AND pagado_at IS NULL AND asiento_id IS NULL AND metodo_pago_id IS NULL AND deleted_at IS NULL",
};

/** pacs-m2: un aviso crítico nuevo o avisado se ve en la campana al instante, sin esperar los 5 minutos de caché. */
export function olvidarContadores() { cacheGeneral = null; cachePapelera.clear(); }

/** Un count(*) o null si falla (en el CRM el error se ignora y queda en 0). */
async function contar(sql: string, r?: Record<string, unknown>): Promise<number | null> {
  try {
    return await num(sql, r);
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
    const f = await uno<{ hoy: number; vencidas: number }>(
      `SELECT count(*) FILTER (WHERE fecha = current_date) AS hoy, count(*) FILTER (WHERE fecha < current_date) AS vencidas FROM agenda.tareas
        WHERE deleted_at IS NULL AND NOT coalesce(completada, false) AND fecha <= current_date
          AND (asignado_a = :u OR (asignado_a IS NULL AND (creado_por = :u OR coalesce(compartida, false))))`,
      { u: usuarioId },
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

async function papelera(usuarioId: number, claims?: AccessClaims): Promise<number> {
  const tipos = claims ? tiposVisibles({ uid: usuarioId, claims }) : [];
  if (!tipos.length) return 0;
  const clave = tipos.map((x) => x.clave).join(), c = cachePapelera.get(clave);
  if (c && c.hasta > Date.now()) return c.n;
  const n = (await contar(`SELECT count(*) FROM (${unionTipos(tipos)}) u`));
  // Si falla no se guarda: el 0 quedaría cinco minutos para todos los que ven lo mismo
  if (n === null) return 0;
  cachePapelera.set(clave, { n, hasta: Date.now() + TTL_MS });
  return n;
}

export async function contadoresMenu(usuarioId: number, claims?: AccessClaims): Promise<ContadoresMenu> {
  const [g, t, p] = await Promise.all([generales(), tareas(usuarioId), papelera(usuarioId, claims)]);
  return { ...g, tareas_hoy: t.hoy, tareas_vencidas: t.vencidas, papelera_total: p };
}
